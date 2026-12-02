// AN-16 (v0.11.0): every message a user can see must exist in both dictionaries.
// Server: each `error` / `code` value an API response can carry, and each TaskError code, is an i18n key.
// Pages: each literal key passed to t(), to the error setters, to the apiError helpers or thrown as an
// Error is an i18n key, and no toast is given raw text. Run by `npm run lint` and `npm run build`.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { en } from "../src/i18n/en";
import { ar } from "../src/i18n/ar";

export type Finding = { file: string; line: number; rule: string; value: string };

const KEY_SHAPE = /^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)+$/;

function walk(dir: string, ext: RegExp, out: string[] = []): string[] {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "__tests__" && e.name !== "node_modules") walk(p, ext, out); }
    else if (ext.test(e.name)) out.push(p);
  }
  return out;
}

const lineOf = (text: string, index: number) => text.slice(0, index).split("\n").length;
// Array.from: the project's TypeScript target cannot iterate matchAll() directly.
const all = (text: string, re: RegExp) => Array.from(text.matchAll(re));

export function checkErrorCodes(root = process.cwd()): { checked: number; findings: Finding[] } {
  const has = (k: string) => Object.prototype.hasOwnProperty.call(en, k) && Object.prototype.hasOwnProperty.call(ar, k);
  const findings: Finding[] = [];
  let checked = 0;
  const rel = (f: string) => relative(root, f).split(sep).join("/");
  const need = (file: string, text: string, index: number, rule: string, value: string) => {
    checked++;
    if (!has(value)) findings.push({ file: rel(file), line: lineOf(text, index), rule, value });
  };

  // Server: API routes, shared libraries and the middleware.
  const server = [...walk(join(root, "src/app/api"), /\.ts$/), ...walk(join(root, "src/lib"), /\.ts$/), join(root, "src/middleware.ts")];
  for (const file of server) {
    const text = readFileSync(file, "utf8");
    for (const m of all(text,/\berror\s*:\s*(["'`])([^"'`]*)\1/g)) need(file, text, m.index ?? 0, "server error value", m[2]);
    for (const m of all(text,/\bcode\s*:\s*(["'`])([^"'`]*)\1/g)) need(file, text, m.index ?? 0, "server code value", m[2]);
    for (const m of all(text,/new TaskError\(\s*\d+\s*,\s*(["'`])([^"'`]*)\1/g)) need(file, text, m.index ?? 0, "TaskError code", m[2]);
  }

  // Pages, components and contexts.
  const client = [
    ...walk(join(root, "src/app"), /\.tsx$/),
    ...walk(join(root, "src/components"), /\.tsx$/),
    ...walk(join(root, "src/contexts"), /\.tsx$/),
  ];
  for (const file of client) {
    const text = readFileSync(file, "utf8");
    for (const m of all(text,/\bt\(\s*(["'])([^"'`]+)\1\s*\)/g)) need(file, text, m.index ?? 0, "t() key", m[2]);
    for (const m of all(text,/\b(?:setError|setUploadError|setFormError|setSaveError)\(\s*(["'])([^"']+)\1\s*\)/g)) need(file, text, m.index ?? 0, "error setter key", m[2]);
    for (const m of all(text,/new Error\(\s*(["'])([^"']+)\1\s*\)/g)) {
      // Hook guards ("useAuth must be used within AuthProvider") are for developers and never reach a user.
      if (/^use[A-Z]\w* must be /.test(m[2])) continue;
      need(file, text, m.index ?? 0, "thrown key", m[2]);
    }
    for (const m of all(text,/\b(?:apiErrorKey|apiErrorText|responseErrorText)\(([^;]*?)\)/g)) {
      for (const lit of all(m[1],/(["'])([^"']+)\1/g)) if (KEY_SHAPE.test(lit[2])) need(file, text, m.index ?? 0, "fallback key", lit[2]);
    }
    for (const m of all(text,/\btoast\.(?:error|success|warning|info|message)\(\s*(["'`])([^"'`]*)/g)) {
      checked++;
      findings.push({ file: rel(file), line: lineOf(text, m.index ?? 0), rule: "toast with raw text (use t())", value: m[2] });
    }
  }
  return { checked, findings };
}

const isCli = process.argv[1] && /check-error-codes\.ts$/.test(process.argv[1]);
if (isCli) {
  const { checked, findings } = checkErrorCodes();
  if (findings.length) {
    console.error(`Messages without a translation in both src/i18n/ar.ts and src/i18n/en.ts (${findings.length}):`);
    for (const f of findings) console.error(`  ${f.file}:${f.line}  [${f.rule}]  ${f.value}`);
    process.exitCode = 1;
  } else {
    console.log(`error-code check passed: ${checked} message references, all translated`);
  }
}
