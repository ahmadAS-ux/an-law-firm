# Client data boundary — checked against the code

| | |
|---|---|
| **Rule** | Fix plan v6, governing principle 2; permissions design v4, principle 14: client (موكّلين) data stays on a separate server with no integration. The system stores only what the firm needs to run its work. |
| **Code checked** | branch `release/v0.11.0` at `13fc04d` (v0.11.0), read-only, 2026-12-03 |
| **Status** | **All four recommendations approved and applied on 2026-12-03** ("Apply all") on `release/v0.11.0`; D12 decided as recommended (name in both languages + email/phone). |

## Findings

| # | Area | What the code does today | Fits the rule? |
|---|---|---|---|
| 1 | Outside connections | No outbound requests, mail service or external SDK anywhere in `src/`. Outlook ID fields exist in the schema but nothing uses them. `Client.zohoCustomerId` is reserved for Zoho Books (accounting, v1.1+), unused. | Yes |
| 2 | Document upload | Files section in the sidebar (`/files`), upload to a case (`POST /api/files`), download, delete; files tabs on client and case pages; `viewFiles` / `uploadFiles` / `deleteFiles` on the new permissions screen. Uploads are refused unless `UPLOAD_STORAGE_DURABLE=true` is set on Render (not set on staging), so no documents can be stored on staging today. | **No** — the feature is visible and would accept client documents once the flag is set |
| 3 | Client record | Form and list use name (Arabic/English), email, phone. The database also has `address`, `addressAr`, `notes`, `notesAr`, and both client routes **accept them from the request** although no screen sends them. Whether staging rows hold any is **UNKNOWN** (no database access yet). | Depends on D12 |
| 4 | Free-text fields | Case description, task description, matter description, work-log notes, rejection and review notes. No help text says what belongs there. | Partly — the plan asks for a line under these fields |
| 5 | Search, reports, export | Work on this system's tables only. | Yes |
| 6 | Backups | `docs/backups/` is git-ignored and under `Documents`, which is a local folder (not redirected to OneDrive; OneDrive and iCloud sync their own folders). Dumps hold user accounts (password hashes) and operational data. An old dump from September (`pre-v0.8.0-2026-09-10…dump`) is still there. | Location yes; the old dump should go once Ahmad agrees |

## Recommendations (each needs Ahmad's word)

1. **Documents (finding 2):** in v0.11.0, before it is merged: remove "Files" from the sidebar and the header search, hide the documents section from the permissions screen and the files tabs on client and case pages, and make the upload route refuse regardless of `UPLOAD_STORAGE_DURABLE`. Keep existing rows and download for anything already stored (expected: none on staging). Re-enable only after an explicit integration decision.
2. **D12 — client fields (finding 3):** recommended boundary: name in both languages plus one contact (email and/or phone). The routes stop accepting `address`/`notes`; the columns stay (no destructive migration) and, once database access exists, are checked for content. Alternative the plan offers: name plus a code matching the separate server's record, no contact details.
3. **Help text (finding 4):** one line under each free-text field: "Describe the work done. Don't copy content from client files." (both languages), and the same sentence in the user guide.
4. **Backups (finding 6):** delete the September dump now; delete the v0.11.0 staging dump once the deploy is verified.
