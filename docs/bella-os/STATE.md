# BELLA OS live-admin integration state

## 2026-12-28 — isolated local milestone

- Repository: existing KapdaMafia-Flagship-Store. Worktree `bella-os-live-admin`, branch `bella-os-live-admin-rbac`, based on `1532f20`. The active `kapda-web-worktree` and older `bella-os` checkouts were left untouched because both contain unrelated dirty work.
- Source audit: current `/admin` has one global `os_*` data set, three user roles, a signed role cookie, unscoped bootstrap, immediate public CMS writes, and seed credentials/catalog/stock. Current Supabase bridge commit is present in this branch, but live persistence and security are not certified.
- Decision: enforce staff capabilities server-side now; re-read active user and role from DB for every private request. Offer owner-managed accounts for cashier, accountant, stock, fulfillment, marketer, website editor, auditor and manager. This is **workspace-wide only** until tenant-scoped schema and repository migration.
- Decision: Website Studio stores draft, published content and revision history as one compare-and-swap document in existing `os_settings`, with owner-only publish/rollback. Public storefront reads only the published snapshot. The preview in admin is a copy preview; full-layout staging preview remains open.
- Security status: after owner approval, live Supabase `os_*` tables now have RLS enabled and direct anon/authenticated grants revoked. The privileged arbitrary-SQL bridge and seed accounts remain blockers before real business data use; see `PRODUCTION-SECURITY-CUTOVER.md` and `THREAT-MODEL.md`.
- Data blocker: current code seeds example owner/cashier credentials, fictional business/GST details, parties, price/cost/tax and stock values. Do not treat them as client records or publish them to a real ledger. Production onboarding and reconciled migration are required.
- Transaction blocker: existing invoice, payment and stock writes are not a single atomic posting with exact money and scoped ledger. Do not run live financial workflows until this is corrected and tested.
- Multi-business next task: add businesses, legal entities, brands, locations, memberships and server-derived active scope; migrate all `os_*` rows and unique keys with a reversible dry run; switch storefront/POS to the same scoped transactional service. Legal mapping for Kapda Mafia and Shoes Mafia is currently undecided and must remain configurable.
- Website next task: full storefront section preview in staging, image/content registry, audit, asset provenance and cache verification; then owner-reviewed publish to live.

## Verification

- `tsc --noEmit`: passed after isolated dependency copy.
- `next build` using Turbopack: blocked by Windows sandbox denying junction creation, unrelated to source compilation.
- `next build --webpack`: passed; 54 static pages generated and admin/site/team routes built.
- `scripts/run-bella-admin-test.cjs`: passed on a local child server with disposable SQLite after synthetic account and site changes. Covered role filtering, owner-only publishing, draft isolation, version conflict, rollback and immediate staff revocation. The test restores the original public headline.
- Initial live Supabase security issue check found critical `rls_disabled_in_public` on all nine `public.os_*` tables. The owner-approved table security migration was applied later in this milestone; see cutover document. Existing `os-db-bridge` still contains a hardcoded secret and accepts arbitrary SQL. Secret value was not copied to Git or documentation.

## 2026-12-28 — BELLA admin UI refinement

- Merged `8ab8888` into the isolated feature branch so the live admin's Excel/CSV upload, barcode labels/scanner, billing documents, spacing and reporting panels are preserved. The active storefront checkout was not edited.
- Read-only browser review of `https://kapdamafia.vercel.app/admin`: Website Settings, Catalog upload modal, Reports and Overview rendered and their controls were present. The modal and desktop settings spacing appeared clear at the observed viewport. Full responsive/keyboard QA was not performed. No live content was submitted.
- Corrected identity in the feature branch to BELLA Business OS with a neutral monogram, current workspace and role. Added a persistent data-verification notice. Reports now withhold stock valuation, profit and tax-payable claims when source records have not been reconciled; no invented COGS fallback. New products default to draft and zero stock. Bulk catalog import is draft-only and does not post opening stock.
- Current live page still shows seeded catalog stock, fabricated legal/GST values and a calculated ₹18,32,760 retail stock figure. Those are not verified client records. The feature branch is **not** deployed; live page remains unchanged.
- Read-only Supabase count check after the live browser review: 2 `os_users`, 20 `os_products`, 2 `os_settings`, 0 `os_invoices`, 0 `os_stock_ledger`. This establishes that the live admin's seeded catalog is now in the configured cloud database; it does not establish real opening stock or safe access.
- After merging `8ab8888`, the 55-page webpack build and TypeScript passed. Rechecked `npx tsc --noEmit`, `npx next build --webpack` (55/55 generated pages) and the synthetic local HTTP regression after the security documentation update. Regression passed role filtering, draft isolation, owner publish, revision conflict, rollback, safe draft import, archive and immediate disabled-user revocation. The test uses an isolated SQLite file and does not write to Supabase.
- Owner approved the server-only Supabase table policy. Migration `bella_os_server_only_rls_20261228` enabled RLS and revoked anon/authenticated grants on all nine tables. SQL verified the policy, Security Advisor returned zero issues, and a fresh live admin read loaded the 20 existing products. No verified pre-change backup was available; do not claim restore readiness. The bridge still connects with privileged `postgres` and accepts arbitrary SQL.
- Vercel project environment metadata shows no `OS_SESSION_SECRET`; values were not decrypted. The branch's production auth guard would require this before deploy. Live seeded accounts remain a risk. No feature branch deploy occurred.
- Defensive attack scenarios and cutover gates are in `THREAT-MODEL.md`.
- Next task: replace insecure bridge and plan owner account cutover, verified backup/restore, tenant-scoped migration and atomic inventory/accounting engine. Then stage and visually test before production cutover. The live BELLA feature branch remains undeployed.
