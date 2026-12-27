# BELLA Business OS — Source Audit (G0)

## Checkpoint audit of `f600b69`

GitHub and the local `bella-os` checkout had the same base. The existing working tree contained storefront edits, draft OS pages, QA screenshots and generated builds. The storefront worktree and existing changes were preserved. Clean validation reconstructed the selected branch files from Git before applying the checkpoint.

| Finding at base | Checkpoint action |
|---|---|
| The published OS shell imported an untracked mock module, failing TypeScript. | Use tracked navigation metadata and role-filter both the sidebar and command palette. |
| Login and session lookup both seeded demo users. The private API was outside the existing proxy matcher. | Opt in to local development demo, isolate its default file, reject demo users when disabled, and put the API behind the private route gate. |
| A02 bulk import and A18 isolated restore were missing. | Add transactional catalog import and an offline restore drill. |
| Tenant owner backup access listed instance-wide manifests including absolute paths. | Require ownership of all current workspaces and omit filesystem paths from HTTP responses. |
| Existing public history includes a storefront `kapda_mafia.db` and three preview logs. Their contents were not approved for reuse in BELLA. | Exclude local databases, logs, private assets, credentials and generated output from this commit. Historical artifact review remains a storefront-owner task. |

## Historical audit

- **Audit date**: 2026-12-27
- **Repository**: `kapda-mafia` checkout
- **HEAD**: `894de70` (`Queue encrypted transactional order confirmations`)
- **Branch state**: Dirty working tree with ongoing storefront/QA changes (preserved untouched).

## Findings & Status

| Area | Path | Observed Status | Severity | Notes |
|---|---|---|---|---|
| Storefront | `src/app/page.tsx`, `src/app/store/[world]/page.tsx`, `src/app/api/commerce/**` | Active / Owned by Codex | Info | Preserved untouched; no destructive edits. |
| OS Shell | `src/components/os-shell.tsx` | DEMO | High | Previously had no server-side auth enforcement and labeled `PREVIEW ENVIRONMENT • DEMO DATASET`. |
| OS RBAC | `src/lib/os/rbac.ts` | PARTIAL | High | 3-line helper checking string array; no tenant scope, session, or server enforcement. |
| OS Data Store | `src/lib/os/mock-store.ts` | DEMO | High | Static mock arrays powering `/os/overview`, `/os/pos`, `/os/inventory`, etc. |
| Legacy Storefront DB | `src/services/database.ts` | IMPLEMENTED-UNVERIFIED | Medium | Uses `@libsql/client` with `file:kapda_mafia.db` fallback. Left isolated from private OS to prevent dual-writer corruption. |
| Existing `os-platform` | `os-platform/server.mjs` | PARTIAL | Low | Standalone zero-dep Node auth shell (`owner`, `manager`, `cashier`, `analyst`) without transactional DB or billing. Its security posture (scrypt, HTTP-only SameSite cookies, fail-closed policy) informed our design. |
| Next.js Version | `package.json` | Next.js 16.3.0 / React 19.2.8 | Info | Has `@libsql/client` `^0.18.0` and `lucide-react` `^1.31.0` already installed; zero new external paid services or SaaS required. |
