"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  type ApiUser,
} from "./api";

type RegisterInput = {
  email: string;
  name: string;
  nickname: string;
  password: string;
};

type AuthContextValue = {
  user: ApiUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  register: (input: RegisterInput) => Promise<string | null>;
  logout: () => Promise<void>;
  refresh: () => Promise<ApiUser | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const me = await getMe();
    setUser(me);
    return me;
  }, []);

  useEffect(() => {
    let cancelled = false;
    getMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const api = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      refresh,
      login: async (email, password) => {
        const result = await loginUser(email, password);
        if (!("success" in result)) return result.error;
        const me = result.user ?? (await getMe());
        setUser(me);
        if (!me) return "Вход выполнен, но профиль не загрузился. Попробуйте ещё раз.";
        return null;
      },
      register: async (input) => {
        const result = await registerUser(input);
        if (!("success" in result)) return result.error;
        const me = result.user ?? (await getMe());
        setUser(me);
        if (!me) return "Аккаунт создан, но сессия не сохранилась. Войдите по email.";
        return null;
      },
      logout: async () => {
        await logoutUser();
        setUser(null);
      },
    }),
    [ready, refresh, user]
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("AuthProvider missing");
  return auth;
}
