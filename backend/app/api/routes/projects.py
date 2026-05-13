from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.enums import TeamRole
from app.models.project import Project
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectRead

router = APIRouter(tags=["projects"])


def _team_membership(db: Session, team_id: int, user_id: int) -> Optional[TeamMember]:
    return db.scalar(select(TeamMember).where(TeamMember.team_id == team_id, TeamMember.user_id == user_id))


@router.get("/teams/{team_id}/projects", response_model=List[ProjectRead])
def list_projects(team_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> List[Project]:
    membership = _team_membership(db, team_id, current_user.id)
    if not membership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Команда не найдена")
    return list(db.scalars(select(Project).where(Project.team_id == team_id).order_by(Project.id.desc())))


@router.post("/teams/{team_id}/projects", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(
    team_id: int,
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Project:
    membership = _team_membership(db, team_id, current_user.id)
    if not membership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Команда не найдена")
    if membership.role not in {TeamRole.OWNER, TeamRole.ADMIN}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    project = Project(
        team_id=team_id,
        name=payload.name,
        description=payload.description,
        status=payload.status,
        created_by=current_user.id,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/projects/{project_id}", response_model=ProjectRead)
def get_project(project_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Project:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Проект не найден")

    membership = _team_membership(db, project.team_id, current_user.id)
    if not membership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Проект не найден")
    return project
