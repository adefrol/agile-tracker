from __future__ import annotations

from typing import List, Tuple

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.enums import TeamRole
from app.models.project import Project
from app.models.task import Task
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.task import TaskCreate, TaskPositionUpdate, TaskRead, TaskStatusUpdate, TaskUpdate

router = APIRouter(tags=["tasks"])


def _project_with_membership(db: Session, project_id: int, user_id: int) -> Tuple[Project, TeamMember]:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Проект не найден")
    membership = db.scalar(select(TeamMember).where(TeamMember.team_id == project.team_id, TeamMember.user_id == user_id))
    if not membership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Проект не найден")
    return project, membership


def _task_with_membership(db: Session, task_id: int, user_id: int) -> Tuple[Task, TeamMember]:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Задача не найдена")
    project, membership = _project_with_membership(db, task.project_id, user_id)
    _ = project
    return task, membership


@router.get("/projects/{project_id}/tasks", response_model=List[TaskRead])
def list_tasks(project_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> List[Task]:
    _project_with_membership(db, project_id, current_user.id)
    statement = select(Task).where(Task.project_id == project_id).order_by(Task.status.asc(), Task.position.asc(), Task.id.asc())
    return list(db.scalars(statement))


@router.post("/projects/{project_id}/tasks", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(
    project_id: int,
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Task:
    project, membership = _project_with_membership(db, project_id, current_user.id)
    _ = project
    if membership.role not in {TeamRole.OWNER, TeamRole.ADMIN, TeamRole.MEMBER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    max_position = db.scalar(
        select(func.coalesce(func.max(Task.position), -1)).where(
            Task.project_id == project_id,
            Task.status == payload.status,
        )
    )
    task = Task(
        project_id=project_id,
        title=payload.title,
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        assignee_id=payload.assignee_id,
        deadline=payload.deadline,
        created_by=current_user.id,
        position=(max_position or 0) + 1,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.get("/tasks/{task_id}", response_model=TaskRead)
def get_task(task_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Task:
    task, _membership = _task_with_membership(db, task_id, current_user.id)
    return task


@router.patch("/tasks/{task_id}", response_model=TaskRead)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Task:
    task, membership = _task_with_membership(db, task_id, current_user.id)
    if membership.role == TeamRole.MEMBER and task.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(task, field, value)

    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}/status", response_model=TaskRead)
def update_task_status(
    task_id: int,
    payload: TaskStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Task:
    task, membership = _task_with_membership(db, task_id, current_user.id)
    if membership.role not in {TeamRole.OWNER, TeamRole.ADMIN, TeamRole.MEMBER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    max_position = db.scalar(
        select(func.coalesce(func.max(Task.position), -1)).where(
            Task.project_id == task.project_id,
            Task.status == payload.status,
        )
    )
    task.status = payload.status
    task.position = (max_position or 0) + 1
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}/position", response_model=TaskRead)
def update_task_position(
    task_id: int,
    payload: TaskPositionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Task:
    task, membership = _task_with_membership(db, task_id, current_user.id)
    if membership.role not in {TeamRole.OWNER, TeamRole.ADMIN, TeamRole.MEMBER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    task.position = payload.position
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_task(task_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Response:
    task, membership = _task_with_membership(db, task_id, current_user.id)
    if membership.role == TeamRole.MEMBER and task.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
