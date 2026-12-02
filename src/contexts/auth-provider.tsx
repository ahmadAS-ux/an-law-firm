"use client";

import * as React from "react";
import type { ClientUserDTO } from "@/types/auth";
import { useRouter } from "next/navigation";
import { useI18n } from "@/contexts/language-context";
import { isMessageKey } from "@/lib/api-error";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { safeNextPath } from "@/lib/safe-next";

type AuthCtx = {
  user: ClientUserDTO | null;
  isLoading: boolean;
  login: (email: string, password: string, next?: string | null) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (key: string) => boolean;
};

const Ctx = React.createContext<AuthCtx | null>(null);
// API calls whose 401 is a normal answer (not an ended session).
const AUTH_ENDPOINTS = new Set(["/api/auth/login", "/api/auth/me", "/api/auth/change-password"]);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<ClientUserDTO | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [expired, setExpired] = React.useState(false);
  const userRef = React.useRef<ClientUserDTO | null>(null);
  const router = useRouter();
  userRef.current = user;

  const refresh = React.useCallback(async () => {
    const res = await fetch("/api/auth/me?optional=1", { credentials: "include" });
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

  // A session can end while a form is open (12-hour expiry, password reset, deactivation).
  // Instead of silently failing, keep the page (and the typed text) and ask for the password again.
  React.useEffect(() => {
    const original = window.fetch;
    const wrapped: typeof window.fetch = async (input, init) => {
      const response = await original(input, init);
      try {
        const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        const target = new URL(raw, window.location.href);
        if (response.status === 401 && userRef.current && target.origin === window.location.origin && target.pathname.startsWith("/api/") && !AUTH_ENDPOINTS.has(target.pathname)) setExpired(true);
      } catch { /* non-URL input: leave the response untouched */ }
      return response;
    };
    window.fetch = wrapped;
    return () => { window.fetch = original; };
  }, []);

  const login = React.useCallback(
    async (email: string, password: string, next?: string | null) => {
      let res: Response;
      try {
        res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new Error("errors.network");
      }
      // AN-16: the thrown message is an i18n key the login page shows; sign-in failures stay generic.
      if (!res.ok) {
        const b = (await res.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(isMessageKey(b.error) ? b.error : "auth.failed");
      }
      const data = await res.json();
      setUser(data.user);
      router.replace(data.user.mustChangePassword ? "/change-password" : safeNextPath(next) ?? "/");
      router.refresh();
    },
    [router],
  );

  const logout = React.useCallback(async () => {
    await fetch("/api/auth/login", { method: "DELETE", credentials: "include" });
    setUser(null);
    setExpired(false);
    router.replace("/login");
    router.refresh();
  }, [router]);

  const value = React.useMemo(
    () => ({ user, isLoading, login, logout, refresh, can: (key: string) => !!user?.permissions.keys[key]?.granted }),
    [user, isLoading, login, logout, refresh],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {expired && user && <SessionExpiredDialog email={user.email} userId={user.id} onRenewed={(u) => { setUser(u); setExpired(false); if (u.mustChangePassword) router.replace("/change-password"); }} onSwitch={() => void logout()} />}
    </Ctx.Provider>
  );
}

function SessionExpiredDialog({ email, userId, onRenewed, onSwitch }: { email: string; userId: string; onRenewed: (u: ClientUserDTO) => void; onSwitch: () => void }) {
  const { t } = useI18n();
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ email, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.user?.id !== userId) { setError(t("auth.failed")); return; }
      onRenewed(data.user);
    } catch { setError(t("errors.network")); } finally { setPassword(""); setBusy(false); }
  }
  return (
    <Dialog open onOpenChange={() => { /* stays open until renewed or switched */ }}>
      <DialogContent showCloseButton={false} className="max-w-[calc(100%-2rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("auth.sessionExpiredTitle")}</DialogTitle>
          <DialogDescription>{t("auth.sessionExpiredBody")}</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <p><bdi dir="ltr">{email}</bdi></p>
          <label className="block space-y-1"><span>{t("auth.password")}</span>
            <input type="password" autoComplete="current-password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className="block w-full rounded border bg-background p-2" />
          </label>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !password}>{t("auth.continue")}</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={onSwitch}>{t("auth.differentAccount")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function useAuth(): AuthCtx {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
