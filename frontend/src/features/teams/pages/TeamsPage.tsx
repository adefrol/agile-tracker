import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../auth/AuthContext";
import { createTeamRequest, listTeamsRequest } from "../api";
import { loadProjectsForTeams } from "../../projects/utils";
import type { Team } from "../../../types/team";
import { getHttpErrorMessage } from "../../../utils/http";

function getCurrentUserRole(team: Team, currentUserId: number | undefined): string {
  const membership = team.members.find((member) => member.user.id === currentUserId);
  return membership?.role ?? "member";
}

function roleLabel(role: string): string {
  if (role === "owner") {
    return "Владелец";
  }
  if (role === "admin") {
    return "Администратор";
  }
  return "Участник";
}

export function TeamsPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadTeams() {
      try {
        const response = await listTeamsRequest();
        setTeams(response);
        const loadedProjects = await loadProjectsForTeams(response);
        const projectCountMap = loadedProjects.reduce<Record<number, number>>((accumulator, project) => {
          accumulator[project.team_id] = (accumulator[project.team_id] ?? 0) + 1;
          return accumulator;
        }, {});
        setTeams(
          response.map((team) => ({
            ...team,
            projectCount: projectCountMap[team.id] ?? 0,
          })) as Team[],
        );
      } catch (loadError) {
        setError(getHttpErrorMessage(loadError, "Не удалось загрузить команды"));
      } finally {
        setIsLoading(false);
      }
    }

    void loadTeams();
  }, []);

  const derivedTeams = useMemo(
    () =>
      teams.map((team) => ({
        ...team,
        role: getCurrentUserRole(team, user?.id),
        membersCount: team.members.length,
        projectsCount: (team as Team & { projectCount?: number }).projectCount ?? 0,
      })),
    [teams, user?.id],
  );

  async function handleCreateTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const createdTeam = await createTeamRequest({
        name,
        description: description || null,
      });
      setTeams((currentTeams) => [createdTeam, ...currentTeams]);
      setName("");
      setDescription("");
    } catch (submitError) {
      setError(getHttpErrorMessage(submitError, "Не удалось создать команду"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">Команды</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">Работа в нескольких командах</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
            Один пользователь может участвовать в нескольких командах, а доступ к действиям ограничивается его ролью.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-500 shadow-sm">
          {isLoading ? "Загружаем команды..." : `Команд доступно: ${teams.length}`}
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900">Создать команду</h2>
          <p className="mt-1 text-sm text-slate-500">Создатель автоматически получает роль владельца.</p>
        </div>
        <form className="grid gap-4 xl:grid-cols-[1fr_1.2fr_auto]" onSubmit={handleCreateTeam}>
          <input
            type="text"
            placeholder="Команда диплома"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <input
            type="text"
            placeholder="Краткое описание команды"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <button
            type="submit"
            disabled={isSubmitting || !name.trim()}
            className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Создаем..." : "Создать"}
          </button>
        </form>
        {error ? <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {derivedTeams.map((team) => (
          <article key={team.name} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{team.name}</h2>
                <p className="mt-1 text-sm text-slate-500">{team.description || "Описание пока не заполнено"}</p>
              </div>
              <span className="rounded-full border border-slate-300 px-3 py-1 text-xs uppercase tracking-[0.18em] text-slate-600">
                {team.membersCount} участников
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Проекты</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{team.projectsCount}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Роль</p>
                <p className="mt-2 text-xl font-semibold text-brand-700">{roleLabel(team.role)}</p>
              </div>
            </div>
            <div className="mt-5">
              <Link to="/app/projects" className="text-sm font-medium text-brand-600 hover:text-brand-700">
                Открыть проекты
              </Link>
            </div>
          </article>
        ))}
      </div>

      {!isLoading && derivedTeams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          Команд пока нет. Создайте первую команду, чтобы начать работать с проектами и задачами.
        </div>
      ) : null}
    </div>
  );
}
