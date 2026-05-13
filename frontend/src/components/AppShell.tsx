import { NavLink } from "react-router-dom";
import type { PropsWithChildren } from "react";

import { useAuth } from "../features/auth/AuthContext";

const navigation = [
  { to: "/app/dashboard", label: "Сводка" },
  { to: "/app/teams", label: "Команды" },
  { to: "/app/projects", label: "Проекты" },
];

export function AppShell({ children }: PropsWithChildren) {
  const { logout, user } = useAuth();
  const initials = user?.name
    ?.split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white px-5 py-6 lg:block">
          <div className="mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brand-600">FlowTask</p>
            <h1 className="mt-2 text-xl font-semibold text-slate-900">Рабочее пространство команды</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Компактный трекер задач на FastAPI, MySQL и kanban-доске.
            </p>
          </div>
          <nav className="space-y-2">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    "block rounded-md px-3 py-2.5 text-sm font-medium transition",
                    isActive
                      ? "bg-brand-50 text-brand-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  ].join(" ")
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="flex min-h-screen flex-1 flex-col">
          <header className="border-b border-slate-200 bg-white px-5 py-3 lg:px-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Рабочая область</p>
                <h2 className="text-base font-semibold text-slate-900">FlowTask</h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 md:flex">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: user?.avatar_color ?? "#6366F1" }}
                  >
                    {initials || "FT"}
                  </div>
                  <div className="pr-1 text-left">
                    <p className="text-sm font-medium text-slate-900">{user?.name ?? "Пользователь"}</p>
                    <p className="text-xs text-slate-500">{user?.email ?? "Нет email"}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 transition hover:border-brand-400 hover:text-slate-900"
                >
                  Выйти
                </button>
              </div>
            </div>
          </header>
          <main className="flex-1 px-5 py-5 lg:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
