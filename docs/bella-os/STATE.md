# BELLA Business OS — Persistent Execution State

- **Updated at**: 2026-12-27
- **Agent**: Antigravity
- **Branch / HEAD**: `894de70` (existing storefront working tree changes preserved untouched)
- **Current Gate**: G0/G1/G2 vertical slice **VERIFIED** locally
- **Objective**: Real, durable, owner-controlled multi-business OS vertical slice (Auth + Multi-Business Isolation + Catalog/Opening Stock + Exact GST Quote → Atomic POS Sale + Balanced Double-Entry GL + Daily Close/Trial Balance + Verified Backup).

## Completed Verified Tasks & Evidence
- `G0-01`: Audited repository and recorded [AUDIT.md](AUDIT.md), [ADR-001](ADRs/001-canonical-store.md), [ADR-002](ADRs/002-auth-rbac.md), and [FEATURE-STATUS.md](FEATURE-STATUS.md).
- `G1-01`: Built isolated local SQLite/libSQL store (`data/bella_os.db`, gitignored) with `PRAGMA foreign_keys = ON`, WAL mode, `scrypt` password hashing, SHA-256-hashed HTTP-only session cookies, and server-derived multi-business RBAC.
- `G2-01`: Built exact integer-paise GST engine (`money.ts`), atomic `BEGIN IMMEDIATE` quote → sale → FY invoice → stock movement → balanced double-entry GL engine (`engine.ts`) with scoped idempotency conflict detection (`409`), and `VACUUM INTO` verified backups (`db.ts`).
- `G2-02`: Implemented private versioned API routes under `/api/business/v1/*`.
- `G2-03`: Connected `/os/login`, `/os/overview`, `/os/pos`, `/os/inventory`, `/os/analytics`, and `/os/settings` to live backend APIs using the Atelier Warm Ivory / Pine Charcoal / Sage design system.
- `TEST-01`: Executed `scripts/test-bella-os.ts` — **10/10 acceptance checks passed** (exact ₹2,999 @ 12% = ₹3,358.88, mixed-tax GST split, quote=sale equality, idempotency replay & 409 conflict, insufficient stock rejection, cross-business isolation, RBAC negative checks, balanced Trial Balance, verified SHA-256 backup).

## Next Executable Tasks
1. **G3**: Add purchases/GRN, sales returns/credit notes, expenses, and shift cash closing.
2. **G4**: Coordinate with Codex to bind storefront checkout to the canonical inventory service (no live cutover without owner approval).
3. **G7**: Connect local Ollama runtime for BELLA Chief of Staff with typed, ACL-scoped tools.

## Local Demo Access
- Start Next.js dev server from `kapda-mafia`: `npm run dev`
- Open `http://localhost:3000/os/login`
- Synthetic Owner: `owner@kapdamafia.local` / `BellaDemo#2026` (accesses both `Kapda Mafia & Shoes Mafia` and `RoastLab Coffee Bar`)
- Synthetic Cashier: `cashier@kapdamafia.local` / `BellaDemo#2026` (scoped to `Kapda Mafia & Shoes Mafia` only; blocked from reports & backups)
