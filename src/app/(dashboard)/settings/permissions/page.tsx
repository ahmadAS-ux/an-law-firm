"use client";

// v0.11.0 (AN-15, permissions design §3–§8, stage A1): role list, one card per section drawn from the registry,
// switches with a help line, sub-options under their parent, scope choice where the server enforces it, a sticky
// save bar, a review list with an optional reason, a warning before leaving with unsaved changes, and the
// numbered version history (read-only). Same API as before: GET/PATCH /api/permissions/matrix.
import * as React from "react";
import { AlertTriangle, History, Lock } from "lucide-react";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { FirmOptions } from "@/components/firm-options";
import { EDITABLE_SCOPES, savableScope } from "@/lib/permission-scopes";
import { PERMISSION_SECTIONS, hasScopeChoice, helpKey, labelKey, sectionEntries, type RegistryEntry } from "@/lib/permission-registry";
import { apiErrorText, responseErrorText } from "@/lib/api-error";
import { fill } from "@/lib/fill";
import { localName } from "@/lib/local-name";
import { formatDay } from "@/lib/format-date";
import { cn } from "@/lib/utils";

type RoleRow = { id: string; name: string; nameAr: string };
type PermissionRow = { id: string; key: string; description: string; descriptionAr: string };
type RolePermRow = { roleId: string; permissionId: string; granted: boolean; scope: string; isLocked: boolean };
type Cell = { granted: boolean; scope: string; isLocked: boolean };
type Grid = Record<string, Record<string, Cell>>; // roleId → permission key → cell
type Person = { id: string; name: string; nameAr: string } | null;
type VersionChange = { role: string; permission: string; from: { granted: boolean; scope: string }; to: { granted: boolean; scope: string } };
type VersionRow = { number: number; kind: string; reason: string | null; changes: VersionChange[]; createdAt: string; actor: Person };
type VersionView = VersionRow & { snapshot: Record<string, Record<string, { granted: boolean; scope: string }>> };

const clone = (g: Grid): Grid => JSON.parse(JSON.stringify(g));

export default function PermissionsPage() {
  const { t, lang } = useI18n();
  const { refresh, can } = useAuth();
  const editable = can("editPermissions");

  const [tab, setTab] = React.useState<"roles" | "firm">("roles");
  const [roles, setRoles] = React.useState<RoleRow[]>([]);
  const [perms, setPerms] = React.useState<Record<string, PermissionRow>>({});
  const [userCounts, setUserCounts] = React.useState<Record<string, number>>({});
  const [original, setOriginal] = React.useState<Grid>({});
  const [dirty, setDirty] = React.useState<Grid>({});
  const [version, setVersion] = React.useState(0);
  const [roleId, setRoleId] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [reviewing, setReviewing] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [saveError, setSaveError] = React.useState("");
  const [stale, setStale] = React.useState(false);
  const [history, setHistory] = React.useState<VersionRow[] | null>(null);
  const [showHistory, setShowHistory] = React.useState(false);
  const [viewing, setViewing] = React.useState<VersionView | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setStale(false);
    try {
      const r = await fetch("/api/permissions/matrix");
      if (!r.ok) { setLoadError(await responseErrorText(t, r, "perm.loadFailed", lang)); return; }
      const d = (await r.json()) as { roles: RoleRow[]; permissions: PermissionRow[]; rolePermissions: RolePermRow[]; userCounts: Record<string, number>; version: number };
      const byId = new Map(d.permissions.map((p) => [p.id, p]));
      const grid: Grid = {};
      for (const rp of d.rolePermissions) {
        const p = byId.get(rp.permissionId);
        if (!p) continue;
        (grid[rp.roleId] ??= {})[p.key] = { granted: rp.granted, scope: rp.scope, isLocked: rp.isLocked };
      }
      setRoles(d.roles);
      setPerms(Object.fromEntries(d.permissions.map((p) => [p.key, p])));
      setUserCounts(d.userCounts ?? {});
      setOriginal(grid);
      setDirty(clone(grid));
      setVersion(d.version);
      setRoleId((prev) => prev || d.roles.find((x) => x.name === "EMPLOYEE")?.id || d.roles[0]?.id || "");
    } catch {
      setLoadError(t("errors.network"));
    } finally {
      setLoading(false);
    }
  }, [t, lang]);

  React.useEffect(() => { void load(); }, [load]);

  const roleLabel = React.useCallback((r: RoleRow | undefined | null) => {
    if (!r) return "";
    const k = `roles.${r.name}`;
    return lang === "ar" ? r.nameAr || t(k) : t(k) !== k ? t(k) : r.name.replace(/_/g, " ");
  }, [lang, t]);
  const optionLabel = (key: string) => { const k = labelKey(key); const v = t(k); return v !== k ? v : lang === "ar" ? perms[key]?.descriptionAr ?? key : perms[key]?.description ?? key; };
  const stateLabel = (c: { granted: boolean; scope: string }, key: string) =>
    !c.granted ? t("permScreen.off") : hasScopeChoice(key) ? `${t("permScreen.on")} — ${t(`perm.scope.${c.scope}`)}` : t("permScreen.on");

  // Every changed cell, in registry order, for the save bar count and the review list.
  const changes = React.useMemo(() => {
    const out: { roleId: string; key: string; from: Cell; to: Cell }[] = [];
    for (const r of roles) for (const key of Object.keys(dirty[r.id] ?? {})) {
      const a = original[r.id]?.[key];
      const b = dirty[r.id][key];
      if (a && !b.isLocked && (a.granted !== b.granted || a.scope !== b.scope)) out.push({ roleId: r.id, key, from: a, to: b });
    }
    return out;
  }, [roles, dirty, original]);

  // Design §7: leaving the page with unsaved changes asks first.
  React.useEffect(() => {
    if (!changes.length) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes.length]);

  function toggle(key: string) {
    const cell = dirty[roleId]?.[key];
    if (!cell || cell.isLocked || !editable || viewing) return;
    const turningOn = !cell.granted;
    // Least privilege (design §2 rule 4): a scoped option switched on starts at "own records"; approving tasks
    // only works with scope ALL.
    const scope = turningOn && hasScopeChoice(key) && !original[roleId]?.[key]?.granted ? "OWN" : key === "approveTasks" ? "ALL" : cell.scope;
    setDirty((prev) => ({ ...prev, [roleId]: { ...prev[roleId], [key]: { ...cell, granted: turningOn, scope } } }));
    setNotice("");
  }

  function setScope(key: string, scope: string) {
    const cell = dirty[roleId]?.[key];
    if (!cell || cell.isLocked || !editable || viewing) return;
    setDirty((prev) => ({ ...prev, [roleId]: { ...prev[roleId], [key]: { ...cell, scope } } }));
  }

  async function save() {
    if (saving || !changes.length) return;
    setSaving(true);
    setSaveError("");
    try {
      const r = await fetch("/api/permissions/matrix", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseVersion: version, reason: reason.trim(), changes: changes.map((c) => ({ roleId: c.roleId, permissionId: perms[c.key].id, granted: c.to.granted, scope: savableScope(c.to.scope) })) }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (b?.error === "perm.staleVersion") setStale(true);
        setSaveError(apiErrorText(t, r.status, b, "errors.generic", lang));
        return;
      }
      setOriginal(clone(dirty));
      setVersion(b.version ?? version);
      setReviewing(false);
      setReason("");
      setHistory(null);
      setNotice(fill(t("permScreen.saved"), { n: String(b.version ?? version) }));
      await refresh();
    } catch {
      setSaveError(t("errors.network"));
    } finally {
      setSaving(false);
    }
  }

  async function openHistory() {
    setShowHistory((v) => !v);
    if (history) return;
    try {
      const r = await fetch("/api/permissions/versions");
      if (!r.ok) { setSaveError(await responseErrorText(t, r, "errors.generic", lang)); return; }
      setHistory(((await r.json()) as { versions: VersionRow[] }).versions);
    } catch { setSaveError(t("errors.network")); }
  }

  async function viewVersion(n: number) {
    try {
      const r = await fetch(`/api/permissions/versions?number=${n}`);
      if (!r.ok) { setSaveError(await responseErrorText(t, r, "errors.generic", lang)); return; }
      setViewing(((await r.json()) as { version: VersionView }).version);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setSaveError(t("errors.network")); }
  }

  if (loading) return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>;
  if (loadError) return <p role="alert" className="text-sm text-destructive">{loadError}</p>;

  const role = roles.find((r) => r.id === roleId) ?? null;
  // Grants shown in the cards: the working copy, or a past version when one is being viewed (read-only).
  const cellOf = (key: string): Cell | undefined => {
    if (viewing && role) { const s = viewing.snapshot[role.name]?.[key]; return s ? { ...s, isLocked: true } : undefined; }
    return dirty[roleId]?.[key];
  };
  const visible = (e: RegistryEntry) => !e.parent || !!cellOf(e.parent)?.granted;
  const when = (iso: string) => formatDay(iso, lang);

  return (
    <div className="space-y-4 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t("permScreen.title")}</h2>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{fill(t("permScreen.version"), { n: String(version) })}</span>
          <Button size="sm" variant="outline" onClick={() => void openHistory()} aria-expanded={showHistory}>
            <History className="me-1 h-4 w-4" />{t("permScreen.history")}
          </Button>
        </div>
      </div>

      <div className="flex gap-1 border-b border-border" role="tablist">
        {(["roles", "firm"] as const).filter((x) => x === "roles" || can("systemSettings")).map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={cn("px-4 py-2 text-sm font-medium border-b-2 -mb-px", tab === x ? "border-heritage-gold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t(x === "roles" ? "permScreen.tabRoles" : "permScreen.tabFirm")}
          </button>
        ))}
      </div>

      {showHistory && (
        <section className="rounded-md border border-heritage-gold/30 bg-card p-4 space-y-3" aria-label={t("permScreen.history")}>
          {!history ? <p className="text-sm text-muted-foreground">{t("common.loading")}</p> : history.length === 0 ? <p className="text-sm text-muted-foreground">{t("permScreen.historyEmpty")}</p> : (
            <ol className="space-y-3">
              {history.map((v) => (
                <li key={v.number} className="rounded border border-border p-3 text-sm space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{fill(t("permScreen.versionTitle"), { n: String(v.number) })}{v.kind === "BASELINE" ? ` — ${t("permScreen.baseline")}` : ""}</span>
                    <Button size="sm" variant="ghost" onClick={() => void viewVersion(v.number)}>{t("permScreen.view")}</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">{v.actor ? <bdi dir="auto">{localName(v.actor, lang)}</bdi> : null}{v.actor ? " — " : ""}{when(v.createdAt)} — {v.reason ? <bdi dir="auto">{v.reason}</bdi> : t("permScreen.noReason")}</p>
                  {v.changes.length > 0 && (
                    <ul className="list-disc ps-5 text-xs">
                      {v.changes.map((c, i) => (
                        <li key={i}>{roleLabel(roles.find((r) => r.name === c.role) ?? { id: "", name: c.role, nameAr: c.role })} — {optionLabel(c.permission)}: {fill(t("permScreen.fromTo"), { from: stateLabel(c.from, c.permission), to: stateLabel(c.to, c.permission) })}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {tab === "firm" ? <FirmOptions /> : (
        <div className="grid gap-4 md:grid-cols-[220px_1fr]">
          {/* Role list: a column on wide screens, a dropdown on phones (design §3). */}
          <div>
            <label className="md:hidden block text-sm">
              <span className="text-muted-foreground">{t("permScreen.chooseRole")}</span>
              <select className="mt-1 w-full rounded-md border border-border bg-background p-2" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                {roles.map((r) => <option key={r.id} value={r.id}>{roleLabel(r)}</option>)}
              </select>
            </label>
            <nav className="hidden md:block space-y-1" aria-label={t("permScreen.roles")}>
              {roles.map((r) => (
                <button key={r.id} onClick={() => setRoleId(r.id)} aria-pressed={r.id === roleId}
                  className={cn("w-full rounded-md px-3 py-2 text-start text-sm", r.id === roleId ? "bg-heritage-gold/15 text-foreground font-medium" : "text-muted-foreground hover:bg-muted")}>
                  <span className="block">{roleLabel(r)}</span>
                  <span className="block text-xs text-muted-foreground">{fill(t("permScreen.users"), { n: String(userCounts[r.id] ?? 0) })}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-4">
            {viewing && (
              <div role="status" className="rounded-md border border-heritage-gold/50 bg-heritage-gold/5 p-3 text-sm space-y-2">
                <p className="font-medium">{fill(t("permScreen.versionTitle"), { n: String(viewing.number) })} — {t("permScreen.readOnly")}</p>
                <Button size="sm" variant="outline" onClick={() => setViewing(null)}>{t("permScreen.backToCurrent")}</Button>
              </div>
            )}
            {role && (
              <div>
                <h3 className="text-base font-semibold">{roleLabel(role)}</h3>
                <p className="text-xs text-muted-foreground">{fill(t("permScreen.users"), { n: String(userCounts[role.id] ?? 0) })}</p>
              </div>
            )}

            {PERMISSION_SECTIONS.map((section) => {
              const entries = sectionEntries(section).filter((e) => perms[e.key] && cellOf(e.key));
              if (!entries.length) return null;
              const on = entries.filter((e) => cellOf(e.key)?.granted).length;
              return (
                <section key={section} className="rounded-md border border-border bg-card" aria-labelledby={`sec-${section}`}>
                  <header className="flex items-center justify-between border-b border-border px-4 py-2">
                    <h4 id={`sec-${section}`} className="font-medium">{t(`permSection.${section}`)}</h4>
                    <span className="text-xs text-muted-foreground">{fill(t("permScreen.sectionCount"), { on: String(on), total: String(entries.length) })}</span>
                  </header>
                  <ul className="divide-y divide-border">
                    {entries.filter(visible).map((e) => {
                      const cell = cellOf(e.key)!;
                      const disabled = cell.isLocked || !editable || !!viewing;
                      const changed = !viewing && (original[roleId]?.[e.key]?.granted !== cell.granted || original[roleId]?.[e.key]?.scope !== cell.scope);
                      const label = optionLabel(e.key);
                      return (
                        <li key={e.key} className={cn("flex flex-col gap-2 px-4 py-3", e.parent && "ps-10", changed && "bg-heritage-gold/5")}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium">
                                {label}
                                {e.risk && <Badge variant="outline" className="ms-2 border-amber-500/50 text-amber-700 dark:text-amber-400"><AlertTriangle className="me-1 h-3 w-3" />{t("permScreen.risk")}</Badge>}
                                {cell.isLocked && !viewing && <span className="ms-2 inline-flex items-center text-xs text-muted-foreground" title={t("permScreen.locked")}><Lock className="me-1 h-3 w-3" />{t("permScreen.locked")}</span>}
                              </p>
                              <p className="text-xs text-muted-foreground">{t(helpKey(e.key))}</p>
                            </div>
                            <button type="button" role="switch" aria-checked={cell.granted} aria-label={`${label} — ${roleLabel(role)}`} disabled={disabled} onClick={() => toggle(e.key)}
                              className={cn("mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-60", cell.granted ? "justify-end bg-heritage-gold" : "justify-start bg-neutral-300 dark:bg-neutral-600")}>
                              {/* Flex alignment follows the page direction: "on" puts the knob at the end side in Arabic and English. */}
                              <span className="h-5 w-5 rounded-full bg-white shadow" />
                            </button>
                          </div>
                          {cell.granted && hasScopeChoice(e.key) && (
                            <label className="flex items-center gap-2 text-xs">
                              <span className="text-muted-foreground">{t("perm.scopeLabel")}</span>
                              <select aria-label={`${t("perm.scopeLabel")} — ${label} — ${roleLabel(role)}`} disabled={disabled} value={savableScope(cell.scope)} onChange={(ev) => setScope(e.key, ev.target.value)}
                                className="rounded border border-border bg-background px-2 py-1 disabled:opacity-60">
                                {EDITABLE_SCOPES.map((s) => <option key={s} value={s}>{t(`perm.scope.${s}`)}</option>)}
                              </select>
                            </label>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>}

      {/* Sticky save bar, only while there are changes (design §3, §7). */}
      {tab === "roles" && !viewing && (changes.length > 0 || saveError) && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-heritage-gold/40 bg-background/95 p-3 shadow-lg backdrop-blur md:ms-60">
          <div className="mx-auto max-w-5xl space-y-3">
            {reviewing && (
              <div className="max-h-[45vh] overflow-y-auto rounded-md border border-border bg-card p-3 space-y-2">
                <p className="font-medium text-sm">{t("permScreen.reviewTitle")}</p>
                <ul className="list-disc ps-5 text-sm">
                  {changes.map((c) => (
                    <li key={c.roleId + c.key}>{roleLabel(roles.find((r) => r.id === c.roleId))} — {optionLabel(c.key)}: {fill(t("permScreen.fromTo"), { from: stateLabel(c.from, c.key), to: stateLabel(c.to, c.key) })}</li>
                  ))}
                </ul>
                <label className="block text-sm">
                  <span className="text-muted-foreground">{t("permScreen.reason")}</span>
                  <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className="mt-1 resize-none" />
                </label>
              </div>
            )}
            {saveError && (
              <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                <span>{saveError}</span>
                {stale && <Button size="sm" variant="outline" onClick={() => void load()}>{t("permScreen.refresh")}</Button>}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">{fill(t("permScreen.unsaved"), { n: String(changes.length) })}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={saving} onClick={() => { setDirty(clone(original)); setReviewing(false); setSaveError(""); }}>{t("permScreen.undo")}</Button>
                {reviewing ? (
                  <Button size="sm" disabled={saving || !changes.length} onClick={() => void save()} className="bg-heritage-gold text-near-black hover:bg-heritage-gold/90">
                    {saving ? t("settings.permissions.saving") : t("common.confirm")}
                  </Button>
                ) : (
                  <Button size="sm" disabled={!changes.length} onClick={() => setReviewing(true)} className="bg-heritage-gold text-near-black hover:bg-heritage-gold/90">
                    {t("settings.permissions.save")}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
