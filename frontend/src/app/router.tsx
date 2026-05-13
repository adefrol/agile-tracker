import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";

import { AppShell } from "../components/AppShell";
import { ProtectedRoute, PublicRoute } from "../features/auth/RouteGuards";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { RegisterPage } from "../features/auth/pages/RegisterPage";
import { DashboardPage } from "../features/dashboard/pages/DashboardPage";
import { ProjectsPage } from "../features/projects/pages/ProjectsPage";
import { ProjectBoardPage } from "../features/projects/pages/ProjectBoardPage";
import { TeamsPage } from "../features/teams/pages/TeamsPage";

function AppLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/login" replace />,
  },
  {
    element: <PublicRoute />,
    children: [
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/register",
        element: <RegisterPage />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/app",
        element: <AppLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/app/dashboard" replace />,
          },
          {
            path: "dashboard",
            element: <DashboardPage />,
          },
          {
            path: "teams",
            element: <TeamsPage />,
          },
          {
            path: "projects",
            element: <ProjectsPage />,
          },
          {
            path: "projects/:projectId",
            element: <ProjectBoardPage />,
          },
        ],
      },
    ],
  },
]);
