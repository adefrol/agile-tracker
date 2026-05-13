import type { Team } from "../../types/team";
import type { ProjectWithTeam } from "../../types/project";
import { listProjectsRequest } from "./api";

export async function loadProjectsForTeams(teams: Team[]): Promise<ProjectWithTeam[]> {
  const projectsByTeam = await Promise.all(
    teams.map(async (team) => {
      const projects = await listProjectsRequest(team.id);
      return projects.map((project) => ({
        ...project,
        teamName: team.name,
      }));
    }),
  );

  return projectsByTeam.flat().sort((left, right) => right.id - left.id);
}

