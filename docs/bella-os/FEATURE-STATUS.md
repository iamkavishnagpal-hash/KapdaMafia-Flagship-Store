# BELLA Business OS — Feature Status

| Requirement | Source/Spec | Code path | Status | Remaining gap |
|---|---|---|---|---|
| Audit & ADRs | G0 | `docs/bella-os/` | VERIFIED | — |
| Private Login & Multi-Business RBAC | G1 | `src/lib/bella-os/auth.ts`, `/api/business/v1/auth/**` | VERIFIED | MFA & account recovery (G11) |
| Canonical Schema & Migrations | G1/G2 | `src/lib/bella-os/db.ts`, `schema.ts` | VERIFIED | PostgreSQL production migration (G11) |
| Exact Paise Money & Item-Level GST | G2 | `src/lib/bella-os/money.ts` | VERIFIED | E-invoice / e-way bill statutory XML |
| Catalog, Variants & Opening Stock | G2 | `/api/business/v1/catalog`, `/os/inventory` | VERIFIED | Barcode label print template |
| POS Quote → Atomic Sale → Invoice/GL | G2 | `src/lib/bella-os/engine.ts`, `/os/pos` | VERIFIED | Thermal ESC/POS USB direct driver |
| Daily Close Report & Trial Balance | G2 | `/api/business/v1/reports/daily`, `/os/analytics` | VERIFIED | Full P&L / Balance Sheet export (G3) |
| Verified Backup & Restore | G2 | `/api/business/v1/backups`, `/os/settings` | VERIFIED | Scheduled encrypted off-site copy (G11) |
| Storefront Live Sync | G4 | Pending | PLANNED | Coordinate with Codex after G2 review |
| BELLA Local LLM Chief of Staff | G7 | Pending | PLANNED | Hardware benchmark & Ollama binding |
