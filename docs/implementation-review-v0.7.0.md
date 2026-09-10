# v0.7.0 implementation review — 2026-09-10

Verdict: BLOCKED-THEN-FIXED

## Fixed during review

`permissions.server.ts` treated PARTIAL as unrestricted granted access. There is no defined predicate for that scope. It now denies; regression coverage includes PARTIAL without context. Phase B replaces ambiguous seed scopes with explicit OWN / OWN_DEPARTMENT / ALL policy. Existing editable rows are not silently overwritten.

## Checked against source and recorded tests

- Token module uses only Edge Web Crypto; middleware denies legacy uploads before Basic auth, covers dotted paths, verifies signatures and expiry; handlers reject inactive/deleted users. Single safe DTO is used by login/me. Session revocation/versioning is Phase B.
- New uploads write private storage; download validates path containment and realpaths, list/read share policy, delete keeps separate authority. beforeFiles rewrite plus real fixture HTTP test denies existing public files. Legacy file scope is intentionally replaced in Phase B, not claimed DB-enforced now.
- Reference seed keeps editable grants/scopes/assignments, reasserts locked Partner/System Admin definitions; demo cleanup enumerates incoming DMMF relations and protects unrelated records; audited users retained; reset captures before/after transactionally. No production/demo account bootstrap exists yet.
- 0_init was generated from committed original snapshot; additions use IF NOT EXISTS and guarded nullable URL change. Repo build/render-build have no DB mutation. Actual dashboard command was never verified; staging recovery is partial, not a release sign-off.
- Original 29bf2e2 report files are live route modules; route guard has six route importers. Screening and isolated omit-file diagnostics are documented. Windows npm lifecycle correction is process-only; Linux is unaffected.
- 52 prior unit tests and 15 HTTP/DB groups are local evidence, not staging evidence. Real restore/disk/visual review remain open. Current shell credentials absent.

## Phase B follow-ups

- Replace all legacy role authorization and nested legal-content leaks with scoped DB keys, including file and report routes.
- Replace shared picker with individual login, sessionVersion and forced password change; explicit audited one-time admin bootstrap is needed because all existing hashes are null. Bootstrap must never create a default staging password.
- Validate matrix request shapes/scopes and keep its mutation/audit atomic; enforce role policy invariants beyond UI.
- Login's inherited hardcoded colors and Latin role fragments are corrected with the replacement bilingual email/password UI.
- Harden private write destinations against pre-existing directory symlinks; read-side realpath checks alone do not constrain writes.

No files deleted. Existing uncommitted .env.example edit is user-owned and excluded from commits. Remote confirmation remains blocked by absent process credentials and incomplete Render OAuth; independent later phases continue under the new standing instructions.
