import { withPermissionCache } from "@/lib/permissions.server";
import { access, safeJson } from "@/lib/api-access";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import {
  NUMBER_FORMAT_KEYS,
  NUMBER_FORMAT_PRESETS,
  NUMBER_YEARLY_KEYS,
  isValidNumberFormat,
  numberFormat,
  numberYearly,
  type NumberKind,
} from "@/lib/record-number";

export const dynamic = "force-dynamic";
const KINDS: NumberKind[] = ["case", "matter"];

// v0.11.0 (permissions design §6, "Firm options" tab): options for the whole firm, not per role.
// Level A starts with case and matter numbering. Gate: systemSettings (design key admin.office_options).
async function current() {
  const out: Record<string, { format: string; yearly: boolean; presets: string[] }> = {};
  for (const kind of KINDS) {
    const format = await numberFormat(kind);
    const presets = NUMBER_FORMAT_PRESETS[kind].includes(format) ? NUMBER_FORMAT_PRESETS[kind] : [format, ...NUMBER_FORMAT_PRESETS[kind]];
    out[kind] = { format, yearly: await numberYearly(kind), presets };
  }
  return out;
}

async function handleGET() {
  const gate = await access("systemSettings"); if (gate instanceof Response) return gate;
  return safeJson({ numbering: await current() });
}

async function handlePATCH(request: Request) {
  const gate = await access("systemSettings"); if (gate instanceof Response) return gate;
  const body = (await request.json().catch(() => null)) as { numbering?: Record<string, { format?: unknown; yearly?: unknown }> } | null;
  const before = await current();
  const next: Record<string, { format: string; yearly: boolean }> = {};
  for (const kind of KINDS) {
    const given = body?.numbering?.[kind];
    if (!given) { next[kind] = { format: before[kind].format, yearly: before[kind].yearly }; continue; }
    // Only the offered formats (or the one already stored) are accepted; free text is a later option (level B).
    if (!isValidNumberFormat(given.format) || !before[kind].presets.includes(given.format) || typeof given.yearly !== "boolean") {
      return safeJson({ error: "firm.formatInvalid" }, { status: 400 });
    }
    next[kind] = { format: given.format, yearly: given.yearly };
  }
  await prisma.$transaction(async (tx) => {
    for (const kind of KINDS) {
      await tx.systemFlag.upsert({ where: { key: NUMBER_FORMAT_KEYS[kind] }, create: { key: NUMBER_FORMAT_KEYS[kind], value: next[kind].format }, update: { value: next[kind].format } });
      const yearly = next[kind].yearly ? "on" : "off";
      await tx.systemFlag.upsert({ where: { key: NUMBER_YEARLY_KEYS[kind] }, create: { key: NUMBER_YEARLY_KEYS[kind], value: yearly }, update: { value: yearly } });
    }
  });
  await createAuditLog(gate.user.id, "FIRM_OPTIONS_UPDATE", "SystemFlag", "numbering", { before, after: next });
  return safeJson({ numbering: await current() });
}

export const GET = withPermissionCache(handleGET);
export const PATCH = withPermissionCache(handlePATCH);
