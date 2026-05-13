from __future__ import annotations

from pydantic import BaseModel


class DashboardSummary(BaseModel):
    teams_count: int
    projects_count: int
    tasks_count: int
    completed_tasks_count: int
    overdue_tasks_count: int

