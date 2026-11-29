// Validates a post-login return path: same-origin app paths only (no scheme, host, protocol-relative or auth pages).
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || typeof value !== "string" || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return null;
  let parsed: URL;
  try { parsed = new URL(value, "http://app.invalid"); } catch { return null; }
  if (parsed.origin !== "http://app.invalid") return null;
  if (parsed.pathname === "/login" || parsed.pathname === "/change-password" || parsed.pathname.startsWith("/api/")) return null;
  return parsed.pathname + parsed.search;
}
