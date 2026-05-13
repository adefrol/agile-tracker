import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { StatCard } from "../../../components/StatCard";
import { getDashboardSummary } from "../api";
import { WelcomePanel } from "../components/WelcomePanel";
import type { DashboardSummary } from "../../../types/dashboard";
import { getHttpErrorMessage } from "../../../utils/http";
import type { ProjectStatus, ProjectWithTeam } from "../../../types/project";
import { listTeamsRequest } from "../../teams/api";
import { loadProjectsForTeams } from "../../projects/utils";

const defaultSummary: DashboardSummary = {
  teams_count: 0,
  projects_count: 0,
  tasks_count: 0,
  completed_tasks_count: 0,
  overdue_tasks_count: 0,
};

function projectStatusLabel(status: ProjectStatus): string {
  if (status === "completed") {
    return "Завершен";
  }
  if (status === "archived") {
    return "Архив";
  }
  return "Активный";
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary>(defaultSummary);
  const [projects, setProjects] = useState<ProjectWithTeam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSummary() {
      try {
        const [summaryResponse, teamsResponse] = await Promise.all([getDashboardSummary(), listTeamsRequest()]);
        setSummary(summaryResponse);
        const loadedProjects = await loadProjectsForTeams(teamsResponse);
        setProjects(loadedProjects.slice(0, 3));
      } catch (loadError) {
        setError(getHttpErrorMessage(loadError, "Не удалось загрузить сводку"));
      } finally {
        setIsLoading(false);
      }
    }

    void loadSummary();
  }, []);

  const stats = [
    { label: "Команды", value: String(summary.teams_count), note: "Рабочие группы, в которых вы уже состоите" },
    { label: "Проекты", value: String(summary.projects_count), note: "Проекты, доступные через ваши команды" },
    { label: "Задачи", value: String(summary.tasks_count), note: "Общий объем видимых задач в аккаунте" },
    { label: "Просрочено", value: String(summary.overdue_tasks_count), note: `Завершено задач: ${summary.completed_tasks_count}` },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <WelcomePanel />
      </section>

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => (
          <StatCard key={item.label} label={item.label} value={isLoading ? "..." : item.value} note={item.note} />
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">Проекты</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-900">Текущий портфель</h2>
            </div>
            <Link to="/app/projects" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-600 transition hover:border-brand-400 hover:text-slate-900">
              Открыть проекты
            </Link>
          </div>
          <div className="mt-6 space-y-3">
            {projects.map((project) => (
              <article
                key={project.id}
                className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{project.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{project.teamName}</p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="rounded-full border border-slate-300 px-3 py-1 text-slate-600">
                    {projectStatusLabel(project.status)}
                  </span>
                  <Link to={`/app/projects/${project.id}`} className="font-medium text-brand-600">
                    Открыть доску
                  </Link>
                </div>
              </article>
            ))}
            {!isLoading && projects.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Проектов пока нет. Создайте первый проект на соответствующей странице.
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">План развития</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">Лента активности отложена</h2>
          <p className="mt-4 text-sm leading-6 text-slate-500">
            Текущий этап закрывает авторизацию, команды, проекты, задачи, drag-and-drop доску и базовые метрики.
            История действий остается следующим этапом после стабилизации основного сценария.
          </p>
          <div className="mt-6 space-y-3">
            {["Авторизация и роли", "Структура проектов", "Работа с доской", "Метрики на дашборде"].map((item) => (
              <div key={item} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
