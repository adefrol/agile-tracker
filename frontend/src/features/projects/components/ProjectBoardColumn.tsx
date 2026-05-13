import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";

import type { TeamMember } from "../../../types/team";
import type { Task, TaskStatus } from "../../../types/task";
import { ProjectTaskCard } from "./ProjectTaskCard";

type ProjectBoardColumnProps = {
  title: string;
  status: TaskStatus;
  tasks: Task[];
  members: TeamMember[];
  onOpenTask: (task: Task) => void;
};

function getAssigneeName(task: Task, members: TeamMember[]): string {
  if (!task.assignee_id) {
    return "Не назначен";
  }

  const member = members.find((item) => item.user.id === task.assignee_id);
  return member?.user.name ?? "Неизвестный пользователь";
}

export function ProjectBoardColumn({ title, status, tasks, members, onOpenTask }: ProjectBoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${status}`,
    data: {
      type: "column",
      status,
    },
  });

  return (
    <section
      ref={setNodeRef}
      className={[
        "flex min-h-[460px] flex-col rounded-lg border bg-slate-100 p-3 shadow-sm",
        isOver ? "border-brand-400" : "border-slate-200",
      ].join(" ")}
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-700">{title}</h2>
        <span className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-500">{tasks.length}</span>
      </div>
      <SortableContext items={tasks.map((task) => `task-${task.id}`)} strategy={verticalListSortingStrategy}>
        <div className="space-y-3">
          {tasks.map((task) => (
            <ProjectTaskCard key={task.id} task={task} assigneeName={getAssigneeName(task, members)} onOpen={onOpenTask} />
          ))}
          {tasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
              Перетащите задачу сюда
            </div>
          ) : null}
        </div>
      </SortableContext>
    </section>
  );
}
