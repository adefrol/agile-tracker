import { apiClient } from "../../api/client";
import type { AuthTokenResponse, AuthUser, LoginPayload, RegisterPayload } from "../../types/auth";

export async function loginRequest(payload: LoginPayload): Promise<AuthTokenResponse> {
  const { data } = await apiClient.post<AuthTokenResponse>("/auth/login", payload);
  return data;
}

export async function registerRequest(payload: RegisterPayload): Promise<AuthTokenResponse> {
  const { data } = await apiClient.post<AuthTokenResponse>("/auth/register", payload);
  return data;
}

export async function meRequest(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>("/auth/me");
  return data;
}

