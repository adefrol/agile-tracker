import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";

import type { Task } from "../../../types/task";

function formatDeadline(value: string | null): string {
  if (!value) {
    return "Без срока";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function priorityTone(priority: Task["priority"]): string {
  if (priority === "urgent") {
    return "text-rose-700 border-rose-200 bg-rose-50";
  }
  if (priority === "high") {
    return "text-amber-700 border-amber-200 bg-amber-50";
  }
  if (priority === "medium") {
    return "text-brand-700 border-brand-200 bg-brand-50";
  }
  return "text-slate-600 border-slate-300 bg-slate-100";
}

function priorityLabel(priority: Task["priority"]): string {
  if (priority === "urgent") {
    return "Срочный";
  }
  if (priority === "high") {
    return "Высокий";
  }
  if (priority === "medium") {
    return "Средний";
  }
  return "Низкий";
}

type ProjectTaskCardProps = {
  task: Task;
  assigneeName: string;
  onOpen: (task: Task) => void;
};

export function ProjectTaskCard({ task, assigneeName, onOpen }: ProjectTaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: {
      type: "task",
      task,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={[
        "rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm",
        isDragging ? "opacity-60 shadow-lg" : "",
      ].join(" ")}
    >
      <h3 className="text-sm font-semibold text-slate-900">{task.title}</h3>
      {task.description ? <p className="mt-2 text-sm leading-5 text-slate-500">{task.description}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className={`rounded-full border px-2.5 py-1 ${priorityTone(task.priority)}`}>{priorityLabel(task.priority)}</span>
        <span className="rounded-full border border-slate-300 px-2.5 py-1 text-slate-600">{assigneeName}</span>
        <span className="rounded-full border border-slate-300 px-2.5 py-1 text-slate-600">{formatDeadline(task.deadline)}</span>
      </div>
      <div className="mt-4">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(task);
          }}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-400 hover:text-slate-900"
        >
          Открыть
        </button>
      </div>
    </article>
  );
}
