from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.enums import TaskStatus
from app.models.project import Project
from app.models.task import Task
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.dashboard import DashboardSummary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> DashboardSummary:
    teams_count = db.scalar(select(func.count(Team.id)).join(TeamMember).where(TeamMember.user_id == current_user.id)) or 0
    projects_count = (
        db.scalar(
            select(func.count(Project.id))
            .join(Team, Team.id == Project.team_id)
            .join(TeamMember, TeamMember.team_id == Team.id)
            .where(TeamMember.user_id == current_user.id)
        )
        or 0
    )
    tasks_count = (
        db.scalar(
            select(func.count(Task.id))
            .join(Project, Project.id == Task.project_id)
            .join(TeamMember, TeamMember.team_id == Project.team_id)
            .where(TeamMember.user_id == current_user.id)
        )
        or 0
    )
    completed_tasks_count = (
        db.scalar(
            select(func.count(Task.id))
            .join(Project, Project.id == Task.project_id)
            .join(TeamMember, TeamMember.team_id == Project.team_id)
            .where(TeamMember.user_id == current_user.id, Task.status == TaskStatus.DONE)
        )
        or 0
    )
    overdue_tasks_count = (
        db.scalar(
            select(func.count(Task.id))
            .join(Project, Project.id == Task.project_id)
            .join(TeamMember, TeamMember.team_id == Project.team_id)
            .where(
                TeamMember.user_id == current_user.id,
                Task.deadline.is_not(None),
                Task.deadline < datetime.now(timezone.utc),
                Task.status != TaskStatus.DONE,
            )
        )
        or 0
    )
    return DashboardSummary(
        teams_count=teams_count,
        projects_count=projects_count,
        tasks_count=tasks_count,
        completed_tasks_count=completed_tasks_count,
        overdue_tasks_count=overdue_tasks_count,
    )

