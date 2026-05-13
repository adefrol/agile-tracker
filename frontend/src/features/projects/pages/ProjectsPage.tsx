import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { listTeamsRequest } from "../../teams/api";
import { createProjectRequest } from "../api";
import { loadProjectsForTeams } from "../utils";
import type { ProjectStatus, ProjectWithTeam } from "../../../types/project";
import type { Team } from "../../../types/team";
import { getHttpErrorMessage } from "../../../utils/http";

const projectStatusOptions: Array<{ value: ProjectStatus; label: string }> = [
  { value: "active", label: "Активный" },
  { value: "completed", label: "Завершен" },
  { value: "archived", label: "Архив" },
];

function statusTone(status: ProjectStatus): string {
  if (status === "completed") {
    return "text-emerald-700 border-emerald-200 bg-emerald-50";
  }
  if (status === "archived") {
    return "text-slate-600 border-slate-300 bg-slate-100";
  }
  return "text-brand-700 border-brand-200 bg-brand-50";
}

function statusLabel(status: ProjectStatus): string {
  return projectStatusOptions.find((option) => option.value === status)?.label ?? status;
}

export function ProjectsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [projects, setProjects] = useState<ProjectWithTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const loadedTeams = await listTeamsRequest();
        setTeams(loadedTeams);
        setSelectedTeamId((current) => current || String(loadedTeams[0]?.id ?? ""));
        const loadedProjects = await loadProjectsForTeams(loadedTeams);
        setProjects(loadedProjects);
      } catch (loadError) {
        setError(getHttpErrorMessage(loadError, "Не удалось загрузить проекты"));
      } finally {
        setIsLoading(false);
      }
    }

    void loadData();
  }, []);

  const activeCount = useMemo(() => projects.filter((project) => project.status === "active").length, [projects]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTeamId) {
      setError("Сначала выберите команду");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const teamId = Number(selectedTeamId);
      const createdProject = await createProjectRequest(teamId, {
        name,
        description: description || null,
        status,
      });
      const teamName = teams.find((team) => team.id === teamId)?.name ?? "Неизвестная команда";
      setProjects((current) => [{ ...createdProject, teamName }, ...current]);
      setName("");
      setDescription("");
      setStatus("active");
    } catch (submitError) {
      setError(getHttpErrorMessage(submitError, "Не удалось создать проект"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">Проекты</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">Структура работы</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
            Проекты сгруппированы по командам, но доступны в одном списке, чтобы быстро переходить к нужной доске.
          </p>
        </div>
        <div className="flex gap-3">
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-500 shadow-sm">
            {isLoading ? "Загрузка..." : `Всего проектов: ${projects.length}`}
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-500 shadow-sm">
            {isLoading ? "Загрузка..." : `Активных: ${activeCount}`}
          </div>
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900">Создать проект</h2>
          <p className="mt-1 text-sm text-slate-500">Проект создается внутри выбранной команды и сразу становится доступен на доске.</p>
        </div>
        <form className="grid gap-4 xl:grid-cols-[220px_1fr_1.2fr_180px_auto]" onSubmit={handleCreateProject}>
          <select
            value={selectedTeamId}
            onChange={(event) => setSelectedTeamId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          >
            <option value="">Выберите команду</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Название проекта"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <input
            type="text"
            placeholder="Описание проекта"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as ProjectStatus)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          >
            {projectStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isSubmitting || !selectedTeamId || !name.trim()}
            className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Создаем..." : "Создать"}
          </button>
        </form>
        {error ? <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {projects.map((project) => (
          <article key={project.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{project.name}</h2>
                <p className="mt-1 text-sm text-slate-500">{project.description || "Описание пока не заполнено"}</p>
              </div>
              <span className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.16em] ${statusTone(project.status)}`}>
                {statusLabel(project.status)}
              </span>
            </div>
            <div className="mt-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Команда</p>
                <p className="mt-2 text-sm font-medium text-slate-700">{project.teamName}</p>
              </div>
              <Link
                to={`/app/projects/${project.id}`}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-600 transition hover:border-brand-400 hover:text-slate-900"
              >
                Открыть доску
              </Link>
            </div>
          </article>
        ))}
      </div>

      {!isLoading && projects.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          Проектов пока нет. Создайте первый проект, чтобы начать наполнять доску.
        </div>
      ) : null}
    </div>
  );
}
