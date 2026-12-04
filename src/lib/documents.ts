// Client data boundary (fix plan v6, governing principle 2; permissions design principle 14): client documents are
// not stored in this system. Uploading stays off unless DOCUMENTS_ENABLED=true is set on purpose, after an explicit
// and separate decision to connect the firm's document store. The v0.7 and v0.8 test harnesses turn it on only
// inside their own local servers, so the dormant upload code keeps its security tests.
export function documentsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.DOCUMENTS_ENABLED === "true";
}
