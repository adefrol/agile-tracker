import { apiClient } from "../../api/client";
import type { CreateTeamPayload, Team } from "../../types/team";

export async function listTeamsRequest(): Promise<Team[]> {
  const { data } = await apiClient.get<Team[]>("/teams");
  return data;
}

export async function createTeamRequest(payload: CreateTeamPayload): Promise<Team> {
  const { data } = await apiClient.post<Team>("/teams", payload);
  return data;
}

export async function getTeamRequest(teamId: number): Promise<Team> {
  const { data } = await apiClient.get<Team>(`/teams/${teamId}`);
  return data;
}
