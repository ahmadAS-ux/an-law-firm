"use client";

import * as React from "react";
import type { ClientUserDTO } from "@/types/auth";
import { useRouter } from "next/navigation";

type AuthCtx = {
  user: ClientUserDTO | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (key: string) => boolean;
};

const Ctx = React.createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<ClientUserDTO | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const router = useRouter();

  const refresh = React.useCallback(async () => {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    if (!res.ok) {
      setUser(null);
      return;
    }
    const data = await res.json();
    setUser(data.user ?? null);
  }, []);

  React.useEffect(() => {
    void refresh().finally(() => setIsLoading(false));
  }, [refresh]);

  const login = React.useCallback(
    async (email: string, password: string) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error("Login failed");
      const data = await res.json();
      setUser(data.user);
      router.replace(data.user.mustChangePassword ? "/change-password" : "/");
      router.refresh();
    },
    [router],
  );

  const logout = React.useCallback(async () => {
    await fetch("/api/auth/login", { method: "DELETE", credentials: "include" });
    setUser(null);
    router.replace("/login");
    router.refresh();
  }, [router]);

  const value = React.useMemo(
    () => ({ user, isLoading, login, logout, refresh, can: (key: string) => !!user?.permissions.keys[key]?.granted }),
    [user, isLoading, login, logout, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
