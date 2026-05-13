from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_db
from app.models.enums import TeamRole
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.team import TeamCreate, TeamMemberAdd, TeamRead

router = APIRouter(prefix="/teams", tags=["teams"])


def _get_membership_or_404(db: Session, team_id: int, user_id: int) -> TeamMember:
    membership = db.scalar(select(TeamMember).where(TeamMember.team_id == team_id, TeamMember.user_id == user_id))
    if not membership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Команда не найдена")
    return membership


@router.get("", response_model=List[TeamRead])
def list_teams(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> List[Team]:
    statement = (
        select(Team)
        .join(TeamMember, TeamMember.team_id == Team.id)
        .where(TeamMember.user_id == current_user.id)
        .options(joinedload(Team.members).joinedload(TeamMember.user))
        .order_by(Team.id.desc())
    )
    return list(db.scalars(statement).unique())


@router.post("", response_model=TeamRead, status_code=status.HTTP_201_CREATED)
def create_team(
    payload: TeamCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Team:
    team = Team(name=payload.name, description=payload.description, created_by=current_user.id)
    db.add(team)
    db.flush()
    db.add(TeamMember(team_id=team.id, user_id=current_user.id, role=TeamRole.OWNER))
    db.commit()
    db.refresh(team)
    return db.scalar(
        select(Team)
        .where(Team.id == team.id)
        .options(joinedload(Team.members).joinedload(TeamMember.user))
    )


@router.get("/{team_id}", response_model=TeamRead)
def get_team(team_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Team:
    _get_membership_or_404(db, team_id, current_user.id)
    team = db.scalar(
        select(Team)
        .where(Team.id == team_id)
        .options(joinedload(Team.members).joinedload(TeamMember.user))
    )
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Команда не найдена")
    return team


@router.post("/{team_id}/members", response_model=TeamRead)
def add_member(
    team_id: int,
    payload: TeamMemberAdd,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Team:
    membership = _get_membership_or_404(db, team_id, current_user.id)
    if membership.role not in {TeamRole.OWNER, TeamRole.ADMIN}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Недостаточно прав")

    user = db.scalar(select(User).where(User.email == payload.email))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")

    existing = db.scalar(select(TeamMember).where(TeamMember.team_id == team_id, TeamMember.user_id == user.id))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Пользователь уже состоит в команде")

    db.add(TeamMember(team_id=team_id, user_id=user.id, role=payload.role))
    db.commit()
    return get_team(team_id=team_id, current_user=current_user, db=db)
