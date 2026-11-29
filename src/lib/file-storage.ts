import path from "node:path";
import { realpath, mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
export function storageRoot() { return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), ".uploads")); }
export function resolveStorageKey(key: string, root = storageRoot()) {
  if (!key || path.isAbsolute(key) || key.includes("..") || key.includes("\\") || key.startsWith("/") || key.includes(":")) throw new Error("Invalid storage key");
  const resolved = path.resolve(root, key);
  const relative = path.relative(path.resolve(root), resolved);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Storage path outside root");
  return resolved;
}
export function newStorageKey(extension: string) {
  if (!/^[a-z0-9]{1,8}$/.test(extension)) throw new Error("Invalid extension");
  const now = new Date();
  return `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/c${randomBytes(12).toString("hex")}.${extension}`;
}
export function legacyStoragePath(url: string) {
  if (!url.startsWith("/uploads/")) throw new Error("Invalid legacy URL");
  return resolveStorageKey(url.slice("/uploads/".length), path.join(process.cwd(), "public", "uploads"));
}
export async function readableFilePath(file: { storageKey: string | null; url: string | null }) {
  const root = file.storageKey ? storageRoot() : path.resolve("public/uploads");
  const candidate = file.storageKey ? resolveStorageKey(file.storageKey) : file.url ? legacyStoragePath(file.url) : null;
  if (!candidate) throw new Error("Missing file storage key");
  const [actual, actualRoot] = await Promise.all([realpath(candidate), realpath(root)]);
  const relative = path.relative(actualRoot, actual);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("File escaped storage root");
  return actual;
}

export async function prepareStorageParent(key:string){const root=storageRoot();const destination=resolveStorageKey(key,root);await mkdir(root,{recursive:true});const actualRoot=await realpath(root);let current=root;for(const segment of path.relative(root,path.dirname(destination)).split(path.sep).filter(Boolean)){current=path.join(current,segment);await mkdir(current,{recursive:true});const actual=await realpath(current);const rel=path.relative(actualRoot,actual);if(rel.startsWith("..")||path.isAbsolute(rel))throw new Error("Storage directory escaped root");}return destination;}

// Render rebuilds the service filesystem on every deploy and restart: files written there are lost unless a
// persistent disk is mounted at UPLOAD_DIR. Uploads stay paused on Render until an administrator confirms the
// mount with UPLOAD_STORAGE_DURABLE=true, so documents are never accepted into storage that will silently vanish.
export function uploadStorageDurable(env: Record<string, string | undefined> = process.env) {
  return !env.RENDER || env.UPLOAD_STORAGE_DURABLE === "true";
}
