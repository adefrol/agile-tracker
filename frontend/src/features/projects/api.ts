import { apiClient } from "../../api/client";
import type { CreateProjectPayload, Project } from "../../types/project";

export async function listProjectsRequest(teamId: number): Promise<Project[]> {
  const { data } = await apiClient.get<Project[]>(`/teams/${teamId}/projects`);
  return data;
}

export async function createProjectRequest(teamId: number, payload: CreateProjectPayload): Promise<Project> {
  const { data } = await apiClient.post<Project>(`/teams/${teamId}/projects`, payload);
  return data;
}

export async function getProjectRequest(projectId: number): Promise<Project> {
  const { data } = await apiClient.get<Project>(`/projects/${projectId}`);
  return data;
}

