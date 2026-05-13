import type { AuthUser } from "./auth";

export type TeamRole = "owner" | "admin" | "member";

export type TeamMember = {
  id: number;
  role: TeamRole;
  user: AuthUser;
};

export type Team = {
  id: number;
  name: string;
  description: string | null;
  created_by: number;
  members: TeamMember[];
};

export type CreateTeamPayload = {
  name: string;
  description?: string | null;
};

