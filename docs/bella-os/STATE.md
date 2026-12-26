# BELLA Business OS — Persistent Execution State

- **Updated at**: 2026-12-27
- **Branch**: `bella-os` (tracking `flagship/bella-os` — `https://github.com/iamkavishnagpal-hash/KapdaMafia-Flagship-Store.git`)
- **Current Gate**: G0–G3 + G6 + G7 (BELLA Chief) **VERIFIED** locally
- **Live Preview URL**: `http://127.0.0.1:33222/os/login` (existing Next.js dev server PID 22408)

## Verified Test Suites (All Passing)
- `scripts/test-bella-os.ts` (G2): **10/10 PASSED** (exact integer-paise GST incl. ₹2,999 @ 12% = ₹3,358.88, quote=sale equality, idempotency replay & 409 conflict, insufficient stock guard, cross-business isolation, RBAC, balanced TB, verified SHA-256 backup).
- `scripts/test-bella-os-g3.ts` (G3): **ALL PASSED** (`RESTOCK` & `DAMAGED` credit notes, over-return rejection, GL 5200 expenses, shift variance math, `GL balanced: Dr 9829870 paise === Cr 9829870 paise`).
- `scripts/test-bella-os-g6-g7.ts` (G6/G7): **ALL PASSED** (BELLA prompt-injection guard, cashier RBAC refusal, daily briefing & staged restock approval, PO→GRN balanced `Dr Inventory / Cr AP`, CRM aggregation, audit trail, `GL Balanced: 7954700 paise`).

## Delivered Modules & Pages
- `/os/login` — Secure scrypt + HTTP-only cookie sign-in with local synthetic demo fill
- `/os/overview` — Live Executive Cockpit with Trial Balance health badge
- `/os/jarvis` — **BELLA Chief of Staff** (animated black Persian male cat with amber eyes, cursor tracking, blinking, breathing, tail sway, typed RBAC-scoped tools, Owner Approval Desk)
- `/os/pos` — Live Counter POS with barcode/SKU search (`F2`), server GST quote locking, Cash/UPI/Card tenders, idempotent checkout & printable receipt modal
- `/os/inventory` — Live stock balances, Add SKU + Opening Stock, reasoned adjustments
- `/os/products` — Multi-brand Merchandising Catalog with margin % and GST slab filters
- `/os/orders` — Posted Invoices & Operating Expenses (GL 5200) with CSV export
- `/os/returns` — Credit Notes (`RESTOCK`/`DAMAGED`) & Shift Cash Closing with live variance preview
- `/os/customers` — Live invoice-aggregated CRM Parties & Purchase Orders / GRN (`GL 2000 AP`)
- `/os/analytics` — Daily Close report, Tender Summary, GST Slabs, Trial Balance & Stock Movement Audit Trail
- `/os/audit` — Live Security & Financial Audit Log Viewer
- `/os/settings` — Verified `VACUUM INTO` SHA-256 Backups & New Business Workspace Onboarding
- Global **Warm Ivory Light / Deep Obsidian Dark** theme toggle + **`⌘K` Command Palette**

## Local Demo Access
- Owner (both `Kapda Mafia & Shoes Mafia` + `RoastLab Coffee Bar`): `owner@kapdamafia.local` / `BellaDemo#2026`
- Cashier (scoped to `Kapda Mafia & Shoes Mafia` only): `cashier@kapdamafia.local` / `BellaDemo#2026`
