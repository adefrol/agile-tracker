import { DndContext, DragEndEvent, PointerSensor, closestCorners, useSensor, useSensors } from "@dnd-kit/core";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";

import { getProjectRequest } from "../api";
import { ProjectBoardColumn } from "../components/ProjectBoardColumn";
import { TaskDetailsModal } from "../components/TaskDetailsModal";
import { getTeamRequest } from "../../teams/api";
import { createTaskRequest, deleteTaskRequest, listTasksRequest, updateTaskPositionRequest, updateTaskRequest, updateTaskStatusRequest } from "../../tasks/api";
import type { Project } from "../../../types/project";
import type { TeamMember } from "../../../types/team";
import type { CreateTaskPayload, Task, TaskPriority, TaskStatus } from "../../../types/task";
import { getHttpErrorMessage } from "../../../utils/http";

const columns: Array<{ title: string; status: TaskStatus }> = [
  { title: "Бэклог", status: "backlog" },
  { title: "К выполнению", status: "todo" },
  { title: "В работе", status: "in_progress" },
  { title: "Проверка", status: "review" },
  { title: "Готово", status: "done" },
];

const priorityOptions: Array<{ value: TaskPriority; label: string }> = [
  { value: "low", label: "Низкий" },
  { value: "medium", label: "Средний" },
  { value: "high", label: "Высокий" },
  { value: "urgent", label: "Срочный" },
];

function groupTasks(tasks: Task[]): Record<TaskStatus, Task[]> {
  return columns.reduce(
    (accumulator, column) => {
      accumulator[column.status] = tasks
        .filter((task) => task.status === column.status)
        .sort((left, right) => left.position - right.position || left.id - right.id);
      return accumulator;
    },
    {} as Record<TaskStatus, Task[]>,
  );
}

function flattenColumns(grouped: Record<TaskStatus, Task[]>): Task[] {
  return columns.flatMap((column) =>
    grouped[column.status].map((task, index) => ({
      ...task,
      position: index,
    })),
  );
}

function normalizeTasks(tasks: Task[]): Task[] {
  return flattenColumns(groupTasks(tasks));
}

function createDeadlineValue(date: string): string | null {
  if (!date) {
    return null;
  }
  return `${date}T12:00:00Z`;
}

export function ProjectBoardPage() {
  const { projectId } = useParams();
  const numericProjectId = Number(projectId);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [assigneeId, setAssigneeId] = useState("");
  const [deadline, setDeadline] = useState("");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingBoard, setIsSavingBoard] = useState(false);
  const [isSavingTask, setIsSavingTask] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadBoard() {
      if (!numericProjectId) {
        setError("Некорректный идентификатор проекта");
        setIsLoading(false);
        return;
      }

      try {
        const loadedProject = await getProjectRequest(numericProjectId);
        const [loadedTasks, loadedTeam] = await Promise.all([
          listTasksRequest(numericProjectId),
          getTeamRequest(loadedProject.team_id),
        ]);
        setProject(loadedProject);
        setMembers(loadedTeam.members);
        setTasks(normalizeTasks(loadedTasks));
      } catch (loadError) {
        setError(getHttpErrorMessage(loadError, "Не удалось загрузить доску проекта"));
      } finally {
        setIsLoading(false);
      }
    }

    void loadBoard();
  }, [numericProjectId]);

  const groupedTasks = useMemo(() => groupTasks(tasks), [tasks]);

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!numericProjectId) {
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const payload: CreateTaskPayload = {
        title,
        description: description || null,
        priority,
        status,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        deadline: createDeadlineValue(deadline),
      };
      const createdTask = await createTaskRequest(numericProjectId, payload);
      setTasks((current) => normalizeTasks([...current, createdTask]));
      setTitle("");
      setDescription("");
      setPriority("medium");
      setStatus("todo");
      setAssigneeId("");
      setDeadline("");
    } catch (submitError) {
      setError(getHttpErrorMessage(submitError, "Не удалось создать задачу"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function persistColumns(nextGrouped: Record<TaskStatus, Task[]>, previousStatus: TaskStatus, nextStatus: TaskStatus, movedTaskId: number) {
    const touchedStatuses = previousStatus === nextStatus ? [nextStatus] : [previousStatus, nextStatus];
    setIsSavingBoard(true);
    try {
      if (previousStatus !== nextStatus) {
        await updateTaskStatusRequest(movedTaskId, nextStatus);
      }

      for (const touchedStatus of touchedStatuses) {
        const statusTasks = nextGrouped[touchedStatus];
        for (let index = 0; index < statusTasks.length; index += 1) {
          await updateTaskPositionRequest(statusTasks[index].id, index);
        }
      }
    } catch (saveError) {
      setError(getHttpErrorMessage(saveError, "Не удалось сохранить порядок на доске"));
      if (numericProjectId) {
        const reloadedTasks = await listTasksRequest(numericProjectId);
        setTasks(normalizeTasks(reloadedTasks));
      }
    } finally {
      setIsSavingBoard(false);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) {
      return;
    }

    const activeTaskId = Number(String(active.id).replace("task-", ""));
    const activeTask = tasks.find((task) => task.id === activeTaskId);
    if (!activeTask) {
      return;
    }

    const previousStatus = activeTask.status;
    const overType = over.data.current?.type as "task" | "column" | undefined;
    const nextStatus =
      overType === "column"
        ? (over.data.current?.status as TaskStatus)
        : ((over.data.current?.task?.status as TaskStatus | undefined) ?? previousStatus);

    const currentGrouped = groupTasks(tasks);
    const sourceTasks = [...currentGrouped[previousStatus]];
    const sourceIndex = sourceTasks.findIndex((task) => task.id === activeTaskId);
    if (sourceIndex === -1) {
      return;
    }

    sourceTasks.splice(sourceIndex, 1);

    const destinationTasks = previousStatus === nextStatus ? sourceTasks : [...currentGrouped[nextStatus]];
    let destinationIndex = destinationTasks.length;

    if (overType === "task") {
      const overTaskId = over.data.current?.task?.id as number | undefined;
      const foundIndex = destinationTasks.findIndex((task) => task.id === overTaskId);
      if (foundIndex >= 0) {
        destinationIndex = foundIndex;
      }
    }

    const movedTask: Task = {
      ...activeTask,
      status: nextStatus,
    };
    destinationTasks.splice(destinationIndex, 0, movedTask);

    const nextGrouped: Record<TaskStatus, Task[]> = {
      ...currentGrouped,
      [previousStatus]: previousStatus === nextStatus ? destinationTasks : sourceTasks,
      [nextStatus]: destinationTasks,
    };

    const nextTasks = flattenColumns(nextGrouped);
    setTasks(nextTasks);
    void persistColumns(groupTasks(nextTasks), previousStatus, nextStatus, activeTaskId);
  }

  async function refreshTasks() {
    if (!numericProjectId) {
      return;
    }
    const reloadedTasks = await listTasksRequest(numericProjectId);
    setTasks(normalizeTasks(reloadedTasks));
  }

  async function handleSaveTask(payload: {
    title: string;
    description: string;
    priority: TaskPriority;
    status: TaskStatus;
    assigneeId: number | null;
    deadline: string;
  }) {
    if (!selectedTask) {
      return;
    }

    setError(null);
    setIsSavingTask(true);
    try {
      await updateTaskRequest(selectedTask.id, {
        title: payload.title,
        description: payload.description || null,
        priority: payload.priority,
        assignee_id: payload.assigneeId,
        deadline: createDeadlineValue(payload.deadline),
      });

      if (payload.status !== selectedTask.status) {
        await updateTaskStatusRequest(selectedTask.id, payload.status);
      }

      await refreshTasks();
      setSelectedTask(null);
    } catch (saveError) {
      setError(getHttpErrorMessage(saveError, "Не удалось сохранить изменения задачи"));
    } finally {
      setIsSavingTask(false);
    }
  }

  async function handleDeleteTask() {
    if (!selectedTask) {
      return;
    }

    setError(null);
    setIsDeletingTask(true);
    try {
      await deleteTaskRequest(selectedTask.id);
      await refreshTasks();
      setSelectedTask(null);
    } catch (deleteError) {
      setError(getHttpErrorMessage(deleteError, "Не удалось удалить задачу"));
    } finally {
      setIsDeletingTask(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600">Доска проекта</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">{isLoading ? "Загружаем проект..." : project?.name ?? "Проект"}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
            Перетаскивайте задачи между колонками, чтобы менять статус. Порядок сохраняется после каждого перемещения.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/app/projects" className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-600 transition hover:border-brand-400 hover:text-slate-900">
            Все проекты
          </Link>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-500 shadow-sm">
            {isSavingBoard ? "Сохраняем доску..." : `Задач: ${tasks.length}`}
          </div>
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900">Создать задачу</h2>
          <p className="mt-1 text-sm text-slate-500">Новая задача сразу появится в выбранной колонке.</p>
        </div>
        <form className="grid gap-3 xl:grid-cols-[1.1fr_1.2fr_150px_150px_170px_150px_auto]" onSubmit={handleCreateTask}>
          <input
            type="text"
            placeholder="Название задачи"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <input
            type="text"
            placeholder="Описание задачи"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value as TaskPriority)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          >
            {priorityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as TaskStatus)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          >
            {columns.map((column) => (
              <option key={column.status} value={column.status}>
                {column.title}
              </option>
            ))}
          </select>
          <select
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          >
            <option value="">Не назначен</option>
            {members.map((member) => (
              <option key={member.id} value={member.user.id}>
                {member.user.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500"
          />
          <button
            type="submit"
            disabled={isSubmitting || !title.trim()}
            className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Создаем..." : "Создать"}
          </button>
        </form>
      </section>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={(event) => void handleDragEnd(event)}>
        <div className="grid min-h-[560px] gap-4 xl:grid-cols-5">
          {columns.map((column) => (
            <ProjectBoardColumn
              key={column.status}
              title={column.title}
              status={column.status}
              tasks={groupedTasks[column.status]}
              members={members}
              onOpenTask={setSelectedTask}
            />
          ))}
        </div>
      </DndContext>

      {selectedTask ? (
        <TaskDetailsModal
          task={selectedTask}
          members={members}
          isSaving={isSavingTask}
          isDeleting={isDeletingTask}
          onClose={() => setSelectedTask(null)}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
        />
      ) : null}
    </div>
  );
}
