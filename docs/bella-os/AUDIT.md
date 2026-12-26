# BELLA Business OS — Source Audit (G0)

- **Audit date**: 2026-12-27
- **Repository**: `kapda-mafia` (`C:\Users\kavish\Desktop\Antigravity\Kapda Mafia\kapda-mafia`)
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
