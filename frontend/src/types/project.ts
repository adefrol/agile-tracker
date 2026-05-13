export type ProjectStatus = "active" | "completed" | "archived";

export type Project = {
  id: number;
  team_id: number;
  name: string;
  description: string | null;
  status: ProjectStatus;
  created_by: number;
};

export type CreateProjectPayload = {
  name: string;
  description?: string | null;
  status?: ProjectStatus;
};

export type ProjectWithTeam = Project & {
  teamName: string;
};

