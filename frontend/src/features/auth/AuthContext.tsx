import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import { meRequest, loginRequest, registerRequest } from "./api";
import { clearStoredToken, getStoredToken, setStoredToken } from "./auth-storage";
import type { AuthUser, LoginPayload, RegisterPayload } from "../../types/auth";
import { getHttpErrorMessage } from "../../utils/http";

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await meRequest();
    setUser(currentUser);
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    try {
      const response = await loginRequest(payload);
      setStoredToken(response.access_token);
      setToken(response.access_token);
      setUser(response.user);
    } catch (error) {
      throw new Error(getHttpErrorMessage(error, "Не удалось выполнить вход"));
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    try {
      const response = await registerRequest(payload);
      setStoredToken(response.access_token);
      setToken(response.access_token);
      setUser(response.user);
    } catch (error) {
      throw new Error(getHttpErrorMessage(error, "Не удалось создать аккаунт"));
    }
  }, []);

  useEffect(() => {
    async function bootstrapAuth() {
      const storedToken = getStoredToken();
      if (!storedToken) {
        setIsInitialized(true);
        return;
      }

      try {
        setToken(storedToken);
        const currentUser = await meRequest();
        setUser(currentUser);
      } catch {
        logout();
      } finally {
        setIsInitialized(true);
      }
    }

    void bootstrapAuth();
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isInitialized,
      login,
      register,
      logout,
      refreshUser,
    }),
    [isInitialized, login, logout, refreshUser, register, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }
  return context;
}
