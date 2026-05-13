import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../AuthContext";
import { demoUsers } from "../demo-users";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await login({ email, password });
      const redirectTo = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/app/dashboard";
      navigate(redirectTo, { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Не удалось выполнить вход");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[1fr_0.9fr]">
        <section className="hidden border-r border-slate-200 bg-slate-100 p-10 lg:block">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brand-600">FlowTask</p>
          <h1 className="mt-8 max-w-md text-4xl font-semibold leading-tight text-slate-900">
            Рабочая доска для команды без перегруженного интерфейса.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600">
            Компактная сводка, роли доступа, несколько команд и kanban-процесс для ежедневной работы и демонстрации.
          </p>
        </section>
        <section className="p-6 sm:p-8 lg:p-9">
          <div className="mx-auto max-w-md">
            <p className="text-sm font-medium text-brand-600">Вход</p>
            <h2 className="mt-2 text-3xl font-semibold text-slate-900">Открыть рабочее пространство</h2>
            <div className="mt-6 flex flex-wrap gap-2">
              {demoUsers.map((demoUser) => (
                <button
                  key={demoUser.email}
                  type="button"
                  onClick={() => {
                    setEmail(demoUser.email);
                    setPassword("");
                  }}
                  className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-400 hover:text-slate-900"
                >
                  {demoUser.label}
                </button>
              ))}
            </div>
            <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-600">Email</span>
                <input
                  type="email"
                  placeholder="anna@flowtask.dev"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-brand-500"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-600">Пароль</span>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-brand-500"
                />
              </label>
              {error ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
              ) : null}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-brand-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Выполняем вход..." : "Войти"}
              </button>
            </form>
            <p className="mt-6 text-sm text-slate-500">
              Еще нет аккаунта?{" "}
              <Link to="/register" className="font-medium text-brand-600 hover:text-brand-700">
                Зарегистрироваться
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
