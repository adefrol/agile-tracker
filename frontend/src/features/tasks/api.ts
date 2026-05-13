import { apiClient } from "../../api/client";
import type { CreateTaskPayload, Task, TaskStatus, UpdateTaskPayload } from "../../types/task";

export async function listTasksRequest(projectId: number): Promise<Task[]> {
  const { data } = await apiClient.get<Task[]>(`/projects/${projectId}/tasks`);
  return data;
}

export async function createTaskRequest(projectId: number, payload: CreateTaskPayload): Promise<Task> {
  const { data } = await apiClient.post<Task>(`/projects/${projectId}/tasks`, payload);
  return data;
}

export async function updateTaskStatusRequest(taskId: number, status: TaskStatus): Promise<Task> {
  const { data } = await apiClient.patch<Task>(`/tasks/${taskId}/status`, { status });
  return data;
}

export async function updateTaskPositionRequest(taskId: number, position: number): Promise<Task> {
  const { data } = await apiClient.patch<Task>(`/tasks/${taskId}/position`, { position });
  return data;
}

export async function updateTaskRequest(taskId: number, payload: UpdateTaskPayload): Promise<Task> {
  const { data } = await apiClient.patch<Task>(`/tasks/${taskId}`, payload);
  return data;
}

export async function deleteTaskRequest(taskId: number): Promise<void> {
  await apiClient.delete(`/tasks/${taskId}`);
}
