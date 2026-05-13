from __future__ import annotations

from datetime import datetime, timedelta, timezone
import os
from typing import Dict, Iterable, Optional

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.security import get_password_hash
from app.db.session import SessionLocal
from app.models.enums import ProjectStatus, TaskPriority, TaskStatus, TeamRole
from app.models.project import Project
from app.models.task import Task
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User

DEMO_PASSWORD_ENV = "DEMO_USER_PASSWORD"
DEMO_USERS = [
    {"name": "Анна Петрова", "email": "anna@flowtask.dev", "avatar_color": "#6366F1"},
    {"name": "Иван Соколов", "email": "ivan@flowtask.dev", "avatar_color": "#0EA5E9"},
    {"name": "Мария Волкова", "email": "maria@flowtask.dev", "avatar_color": "#10B981"},
    {"name": "Никита Орлов", "email": "nikita@flowtask.dev", "avatar_color": "#F59E0B"},
]
DEMO_TEAM_NAMES = ["Команда диплома", "Дизайн-команда", "Контент-группа"]
LEGACY_DEMO_TEAM_NAMES = ["Diploma Team", "Design Crew", "Marketing Ops"]


def _delete_existing_demo_data(db: Session) -> None:
    demo_emails = [user["email"] for user in DEMO_USERS]
    demo_user_ids = list(db.scalars(select(User.id).where(User.email.in_(demo_emails))))

    team_filter = Team.name.in_(DEMO_TEAM_NAMES + LEGACY_DEMO_TEAM_NAMES)
    if demo_user_ids:
        team_filter = or_(team_filter, Team.created_by.in_(demo_user_ids))

    demo_team_ids = list(db.scalars(select(Team.id).where(team_filter)))

    project_filters = []
    if demo_team_ids:
        project_filters.append(Project.team_id.in_(demo_team_ids))
    if demo_user_ids:
        project_filters.append(Project.created_by.in_(demo_user_ids))
    demo_project_ids = list(db.scalars(select(Project.id).where(or_(*project_filters)))) if project_filters else []

    task_filters = []
    if demo_project_ids:
        task_filters.append(Task.project_id.in_(demo_project_ids))
    if demo_user_ids:
        task_filters.append(Task.created_by.in_(demo_user_ids))
        task_filters.append(Task.assignee_id.in_(demo_user_ids))
    if task_filters:
        db.execute(delete(Task).where(or_(*task_filters)))

    if demo_project_ids:
        db.execute(delete(Project).where(Project.id.in_(demo_project_ids)))

    member_filters = []
    if demo_team_ids:
        member_filters.append(TeamMember.team_id.in_(demo_team_ids))
    if demo_user_ids:
        member_filters.append(TeamMember.user_id.in_(demo_user_ids))
    if member_filters:
        db.execute(delete(TeamMember).where(or_(*member_filters)))

    if demo_team_ids:
        db.execute(delete(Team).where(Team.id.in_(demo_team_ids)))

    if demo_user_ids:
        db.execute(delete(User).where(User.id.in_(demo_user_ids)))

    db.flush()


def _create_demo_users(db: Session) -> Dict[str, User]:
    users_by_email: Dict[str, User] = {}
    demo_password = os.getenv(DEMO_PASSWORD_ENV)
    if not demo_password:
        raise RuntimeError(f"Set {DEMO_PASSWORD_ENV} before running demo seed")
    password_hash = get_password_hash(demo_password)

    for user_data in DEMO_USERS:
        user = User(
            name=user_data["name"],
            email=user_data["email"],
            avatar_color=user_data["avatar_color"],
            password_hash=password_hash,
        )
        db.add(user)
        db.flush()
        users_by_email[user.email] = user

    return users_by_email


def _attach_member(db: Session, team: Team, user: User, role: TeamRole) -> None:
    db.add(TeamMember(team_id=team.id, user_id=user.id, role=role))


def _create_team(
    db: Session,
    *,
    name: str,
    description: str,
    owner: User,
    memberships: Iterable[tuple[User, TeamRole]],
) -> Team:
    team = Team(name=name, description=description, created_by=owner.id)
    db.add(team)
    db.flush()

    for user, role in memberships:
        _attach_member(db, team, user, role)

    return team


def _create_project(
    db: Session,
    *,
    team: Team,
    creator: User,
    name: str,
    description: str,
    status: ProjectStatus = ProjectStatus.ACTIVE,
) -> Project:
    project = Project(
        team_id=team.id,
        name=name,
        description=description,
        status=status,
        created_by=creator.id,
    )
    db.add(project)
    db.flush()
    return project


def _create_task(
    db: Session,
    *,
    project: Project,
    creator: User,
    title: str,
    description: str,
    status: TaskStatus,
    priority: TaskPriority,
    position: int,
    assignee: Optional[User] = None,
    deadline_offset_days: Optional[int] = None,
) -> None:
    deadline = None
    if deadline_offset_days is not None:
        deadline = datetime.now(timezone.utc) + timedelta(days=deadline_offset_days)

    task = Task(
        project_id=project.id,
        title=title,
        description=description,
        status=status,
        priority=priority,
        assignee_id=assignee.id if assignee else None,
        created_by=creator.id,
        deadline=deadline,
        position=position,
    )
    db.add(task)


def seed_demo_data() -> None:
    db = SessionLocal()
    try:
        _delete_existing_demo_data(db)
        users = _create_demo_users(db)

        anna = users["anna@flowtask.dev"]
        ivan = users["ivan@flowtask.dev"]
        maria = users["maria@flowtask.dev"]
        nikita = users["nikita@flowtask.dev"]

        diploma_team = _create_team(
            db,
            name="Команда диплома",
            description="Основная команда для разработки FlowTask и подготовки к защите.",
            owner=anna,
            memberships=[
                (anna, TeamRole.OWNER),
                (ivan, TeamRole.ADMIN),
                (maria, TeamRole.MEMBER),
                (nikita, TeamRole.MEMBER),
            ],
        )
        design_team = _create_team(
            db,
            name="Дизайн-команда",
            description="Полировка интерфейса, скриншоты и визуальные материалы для показа.",
            owner=maria,
            memberships=[
                (maria, TeamRole.OWNER),
                (anna, TeamRole.ADMIN),
                (ivan, TeamRole.MEMBER),
            ],
        )
        marketing_team = _create_team(
            db,
            name="Контент-группа",
            description="Сценарий защиты, структура демонстрации и подготовка содержимого.",
            owner=nikita,
            memberships=[
                (nikita, TeamRole.OWNER),
                (anna, TeamRole.ADMIN),
                (maria, TeamRole.MEMBER),
            ],
        )

        flowtask_project = _create_project(
            db,
            team=diploma_team,
            creator=anna,
            name="FlowTask MVP",
            description="Основная реализация авторизации, команд, проектов, задач и канбан-доски.",
        )
        defense_project = _create_project(
            db,
            team=diploma_team,
            creator=ivan,
            name="Подготовка к защите",
            description="Слайды, скриншоты, сценарий показа и структура выступления.",
        )
        redesign_project = _create_project(
            db,
            team=design_team,
            creator=maria,
            name="Редизайн дашборда",
            description="Уточнить иерархию, плотность и состояния интерфейса для показа.",
        )
        content_project = _create_project(
            db,
            team=marketing_team,
            creator=nikita,
            name="Демо-наполнение",
            description="Подготовить реалистичные задачи и примеры для демонстрации приложения.",
            status=ProjectStatus.ACTIVE,
        )

        # FlowTask MVP tasks
        _create_task(
            db,
            project=flowtask_project,
            creator=anna,
            title="Проверить полноту API для сценария с задачами",
            description="Убедиться, что авторизация, команды, проекты, задачи и дашборд покрывают демонстрационный сценарий.",
            status=TaskStatus.BACKLOG,
            priority=TaskPriority.HIGH,
            position=0,
            assignee=anna,
            deadline_offset_days=4,
        )
        _create_task(
            db,
            project=flowtask_project,
            creator=ivan,
            title="Добавить команду для демо-данных",
            description="Подготовить повторяемое заполнение базы пользователями, командами, проектами и задачами.",
            status=TaskStatus.TODO,
            priority=TaskPriority.URGENT,
            position=0,
            assignee=ivan,
            deadline_offset_days=1,
        )
        _create_task(
            db,
            project=flowtask_project,
            creator=ivan,
            title="Подключить модальное окно редактирования задачи",
            description="Разрешить изменение названия, статуса, дедлайна, приоритета и исполнителя прямо с доски.",
            status=TaskStatus.IN_PROGRESS,
            priority=TaskPriority.HIGH,
            position=0,
            assignee=ivan,
            deadline_offset_days=2,
        )
        _create_task(
            db,
            project=flowtask_project,
            creator=maria,
            title="Привести в порядок пустые состояния",
            description="Сделать первые экраны и состояния после seed аккуратными для показа.",
            status=TaskStatus.REVIEW,
            priority=TaskPriority.MEDIUM,
            position=0,
            assignee=maria,
            deadline_offset_days=2,
        )
        _create_task(
            db,
            project=flowtask_project,
            creator=anna,
            title="Проверить сохранение drag-and-drop",
            description="Убедиться, что после перемещения задач сохраняются статус и порядок даже после перезагрузки.",
            status=TaskStatus.DONE,
            priority=TaskPriority.HIGH,
            position=0,
            assignee=anna,
            deadline_offset_days=-1,
        )

        # Defense Preparation tasks
        _create_task(
            db,
            project=defense_project,
            creator=anna,
            title="Подготовить сценарий защиты",
            description="Описать точный порядок: вход, работа с доской, создание задачи и возврат к дашборду.",
            status=TaskStatus.TODO,
            priority=TaskPriority.HIGH,
            position=0,
            assignee=nikita,
            deadline_offset_days=3,
        )
        _create_task(
            db,
            project=defense_project,
            creator=nikita,
            title="Сделать скриншоты интерфейса",
            description="Подготовить скриншоты дашборда, команд, проектов и доски для отчёта.",
            status=TaskStatus.IN_PROGRESS,
            priority=TaskPriority.MEDIUM,
            position=0,
            assignee=maria,
            deadline_offset_days=4,
        )
        _create_task(
            db,
            project=defense_project,
            creator=ivan,
            title="Подготовить запасной демо-аккаунт",
            description="Оставить заранее известный аккаунт для быстрого входа во время защиты.",
            status=TaskStatus.DONE,
            priority=TaskPriority.LOW,
            position=0,
            assignee=ivan,
            deadline_offset_days=-2,
        )

        # Dashboard redesign tasks
        _create_task(
            db,
            project=redesign_project,
            creator=maria,
            title="Уточнить иерархию карточек статистики",
            description="Сбалансировать подписи, значения и пояснения для быстрого чтения на демонстрации.",
            status=TaskStatus.TODO,
            priority=TaskPriority.MEDIUM,
            position=0,
            assignee=maria,
            deadline_offset_days=5,
        )
        _create_task(
            db,
            project=redesign_project,
            creator=anna,
            title="Уплотнить список проектов",
            description="Снизить визуальный шум и при этом сохранить заметными команду и статус проекта.",
            status=TaskStatus.REVIEW,
            priority=TaskPriority.MEDIUM,
            position=0,
            assignee=anna,
            deadline_offset_days=4,
        )

        # Demo content tasks
        _create_task(
            db,
            project=content_project,
            creator=nikita,
            title="Подготовить реалистичные задачи на доске",
            description="Заполнить проект задачами во всех статусах, чтобы канбан выглядел правдоподобно.",
            status=TaskStatus.TODO,
            priority=TaskPriority.HIGH,
            position=0,
            assignee=nikita,
            deadline_offset_days=2,
        )
        _create_task(
            db,
            project=content_project,
            creator=maria,
            title="Согласовать тексты интерфейса со сценарием защиты",
            description="Привести подписи и описания в приложении к единому демонстрационному сценарию.",
            status=TaskStatus.IN_PROGRESS,
            priority=TaskPriority.MEDIUM,
            position=0,
            assignee=maria,
            deadline_offset_days=3,
        )

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def main() -> None:
    seed_demo_data()
    print("Демо-данные успешно добавлены.")
    print("Демо-пользователи:")
    for user in DEMO_USERS:
        print(f"- {user['email']} / пароль из переменной {DEMO_PASSWORD_ENV}")


if __name__ == "__main__":
    main()
