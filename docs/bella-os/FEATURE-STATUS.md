# BELLA Business OS — Feature Status

| Requirement | Source/Spec | Code path | Status | Remaining gap |
|---|---|---|---|---|
| Audit & ADRs | G0 | `docs/bella-os/` | VERIFIED | — |
| First-owner bootstrapping, local login & multi-business RBAC | G1 | `scripts/bootstrap-bella-os.ts`, `/api/business/v1/auth/**` | PARTIAL | CLI verified. Staff provisioning, MFA, recovery and private LAN ingress remain open. |
| Canonical Schema & Migrations | G1/G2 | `src/lib/bella-os/db.ts`, `schema.ts` | VERIFIED | PostgreSQL production migration (G11) |
| Exact Paise Money & Item-Level GST | G2 | `src/lib/bella-os/money.ts` | VERIFIED | E-invoice / e-way bill statutory XML |
| Catalog, merchandising & opening-stock import | G2 | `/api/business/v1/catalog/import`, `/os/inventory/import` | VERIFIED | Synthetic A02 passes. Legacy export mapping, reconciliation and barcode print remain open. |
| POS Quote → Atomic Sale → Invoice/GL | G2 | `src/lib/bella-os/engine.ts`, `/os/pos` | VERIFIED | Thermal ESC/POS USB direct driver |
| Daily Close Report & Trial Balance | G2 | `/api/business/v1/reports/daily`, `/os/analytics` | VERIFIED | Full P&L / Balance Sheet export (G3+) |
| Backup & isolated restore | G2 | `/api/business/v1/backups`, `scripts/restore-bella-backup.cjs` | PARTIAL | Verified plaintext DB snapshot and no-overwrite drill. Media, encryption, retention and cutover remain open. |
| Credit Notes (`RESTOCK` / `DAMAGED`) | G3 | `src/lib/bella-os/g3-engine.ts`, `/os/returns` | VERIFIED | — |
| Operating Expenses (GL 5200) | G3 | `/api/business/v1/g3/expenses`, `/os/orders` | VERIFIED | Receipt attachment upload |
| Shift Cash Closing & Variance | G3 | `/api/business/v1/g3/shifts`, `/os/returns` | VERIFIED | — |
| Purchase Orders & GRN (GL 2000 AP) | G3/G6 | `src/lib/bella-os/g6-engine.ts`, `/os/customers` | VERIFIED | Supplier payment settlement |
| CRM Parties (Real Invoice Aggregation) | G6 | `/api/business/v1/g6/parties`, `/os/customers` | VERIFIED | Loyalty / WhatsApp campaigns |
| Security & Audit Log Viewer | G6 | `/api/business/v1/g6/audit`, `/os/audit` | VERIFIED | Log export & retention policy |
| BELLA black Persian avatar & scoped chief tools | G7 | `BellaCatAvatar.tsx`, `bella-chief.ts`, `/os/jarvis` | PARTIAL | Typed report and approval flows tested. A local LLM, voice and hardware benchmark remain open. |
| Light / Dark Themes & `⌘K` Command Palette | UX | `os-theme.css`, `CommandPalette.tsx`, `os-shell.tsx` | VERIFIED | — |
| Storefront Live Sync | G4 | Pending | PLANNED | Coordinate with Codex after owner review |
| Coffee pack | G9 | RoastLab fixture | DEMO | Tested as a second isolated tenant. Ingredient recipes, consumption, wastage and kitchen workflow remain open. |
