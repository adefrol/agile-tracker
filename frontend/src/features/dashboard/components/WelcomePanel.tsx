import { useAuth } from "../../auth/AuthContext";

export function WelcomePanel() {
  const { user } = useAuth();

  return (
    <div>
      <p className="text-sm font-medium text-brand-600">Сводка</p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-900">Пульс проектов</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
        {user?.name ? `${user.name}, ` : ""}
        в первой версии интерфейс остается плотным: ключевые метрики, состояние проектов и быстрый переход обратно в работу.
      </p>
    </div>
  );
}
