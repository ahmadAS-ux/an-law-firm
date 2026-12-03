"use client";
// Whether System Admin may see task details (SystemFlag SYSTEM_ADMIN_TASK_CONTEXT). v0.11.0: lives on the
// "Firm options" tab and follows the permission, not a role name. Named exception (AN-15 C6): System Admin
// cannot change the switch that governs its own access; the server refuses it too.
import * as React from "react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/contexts/language-context";
import { apiErrorText } from "@/lib/api-error";

export function TaskContextSetting() {
  const { user, can } = useAuth();
  const { t, lang } = useI18n();
  const [enabled, setEnabled] = React.useState(false);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const allowed = can("editPermissions") && user?.roleName !== "SYSTEM_ADMIN";

  React.useEffect(() => {
    if (!allowed) return;
    fetch("/api/permissions/task-context")
      .then((r) => r.json())
      .then((b) => setEnabled(b.enabled === true))
      .catch(() => setError(t("errors.network")));
  }, [allowed, t]);

  if (!allowed) return null;
  return (
    <div className="space-y-1">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={enabled} disabled={busy} onChange={async (e) => {
          const value = e.target.checked;
          setBusy(true);
          setError("");
          try {
            const r = await fetch("/api/permissions/task-context", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: value }) });
            const b = await r.json().catch(() => ({}));
            if (r.ok) setEnabled(value); else setError(apiErrorText(t, r.status, b, "errors.generic", lang));
          } catch {
            setError(t("errors.network"));
          } finally {
            setBusy(false);
          }
        }} />
        <span>{t("permissions.taskContext")}</span>
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
