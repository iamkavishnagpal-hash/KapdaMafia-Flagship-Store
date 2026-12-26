# BELLA Business OS — Feature Status

| Requirement | Source/Spec | Code path | Status | Remaining gap |
|---|---|---|---|---|
| Audit & ADRs | G0 | `docs/bella-os/` | VERIFIED | — |
| Private Login & Multi-Business RBAC | G1 | `src/lib/bella-os/auth.ts`, `/api/business/v1/auth/**` | VERIFIED | MFA & account recovery (G11) |
| Canonical Schema & Migrations | G1/G2 | `src/lib/bella-os/db.ts`, `schema.ts` | VERIFIED | PostgreSQL production migration (G11) |
| Exact Paise Money & Item-Level GST | G2 | `src/lib/bella-os/money.ts` | VERIFIED | E-invoice / e-way bill statutory XML |
| Catalog, Merchandising & Opening Stock | G2 | `/api/business/v1/catalog`, `/os/inventory`, `/os/products` | VERIFIED | Barcode label print template |
| POS Quote → Atomic Sale → Invoice/GL | G2 | `src/lib/bella-os/engine.ts`, `/os/pos` | VERIFIED | Thermal ESC/POS USB direct driver |
| Daily Close Report & Trial Balance | G2 | `/api/business/v1/reports/daily`, `/os/analytics` | VERIFIED | Full P&L / Balance Sheet export (G3+) |
| Verified Backup & Restore | G2 | `/api/business/v1/backups`, `/os/settings` | VERIFIED | Scheduled encrypted off-site copy (G11) |
| Credit Notes (`RESTOCK` / `DAMAGED`) | G3 | `src/lib/bella-os/g3-engine.ts`, `/os/returns` | VERIFIED | — |
| Operating Expenses (GL 5200) | G3 | `/api/business/v1/g3/expenses`, `/os/orders` | VERIFIED | Receipt attachment upload |
| Shift Cash Closing & Variance | G3 | `/api/business/v1/g3/shifts`, `/os/returns` | VERIFIED | — |
| Purchase Orders & GRN (GL 2000 AP) | G3/G6 | `src/lib/bella-os/g6-engine.ts`, `/os/customers` | VERIFIED | Supplier payment settlement |
| CRM Parties (Real Invoice Aggregation) | G6 | `/api/business/v1/g6/parties`, `/os/customers` | VERIFIED | Loyalty / WhatsApp campaigns |
| Security & Audit Log Viewer | G6 | `/api/business/v1/g6/audit`, `/os/audit` | VERIFIED | Log export & retention policy |
| BELLA Black Persian Cat Avatar & AI Chief | G7 | `BellaCatAvatar.tsx`, `bella-chief.ts`, `/os/jarvis` | VERIFIED | Optional local Ollama / voice hook |
| Light / Dark Themes & `⌘K` Command Palette | UX | `os-theme.css`, `CommandPalette.tsx`, `os-shell.tsx` | VERIFIED | — |
| Storefront Live Sync | G4 | Pending | PLANNED | Coordinate with Codex after owner review |
