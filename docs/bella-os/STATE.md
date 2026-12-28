# BELLA OS live-admin integration state

## 2026-12-28 — isolated local milestone

- Repository: existing KapdaMafia-Flagship-Store. Worktree `bella-os-live-admin`, branch `bella-os-live-admin-rbac`, based on `1532f20`. The active `kapda-web-worktree` and older `bella-os` checkouts were left untouched because both contain unrelated dirty work.
- Source audit: current `/admin` has one global `os_*` data set, three user roles, a signed role cookie, unscoped bootstrap, immediate public CMS writes, and seed credentials/catalog/stock. Current Supabase bridge commit is present in this branch, but live persistence and security are not certified.
- Decision: enforce staff capabilities server-side now; re-read active user and role from DB for every private request. Offer owner-managed accounts for cashier, accountant, stock, fulfillment, marketer, website editor, auditor and manager. This is **workspace-wide only** until tenant-scoped schema and repository migration.
- Decision: Website Studio stores draft, published content and revision history as one compare-and-swap document in existing `os_settings`, with owner-only publish/rollback. Public storefront reads only the published snapshot. The preview in admin is a copy preview; full-layout staging preview remains open.
- Security blocker: public Supabase `os_*` tables were previously verified with RLS disabled and anon privileges. This branch does not alter production database policy. Review bridge authentication and owner-approved policies before live deployment or real data use.
- Data blocker: current code seeds example owner/cashier credentials, fictional business/GST details, parties, price/cost/tax and stock values. Do not treat them as client records or publish them to a real ledger. Production onboarding and reconciled migration are required.
- Transaction blocker: existing invoice, payment and stock writes are not a single atomic posting with exact money and scoped ledger. Do not run live financial workflows until this is corrected and tested.
- Multi-business next task: add businesses, legal entities, brands, locations, memberships and server-derived active scope; migrate all `os_*` rows and unique keys with a reversible dry run; switch storefront/POS to the same scoped transactional service. Legal mapping for Kapda Mafia and Shoes Mafia is currently undecided and must remain configurable.
- Website next task: full storefront section preview in staging, image/content registry, audit, asset provenance and cache verification; then owner-reviewed publish to live.

## Verification

- `tsc --noEmit`: passed after isolated dependency copy.
- `next build` using Turbopack: blocked by Windows sandbox denying junction creation, unrelated to source compilation.
- `next build --webpack`: passed; 54 static pages generated and admin/site/team routes built.
- `scripts/run-bella-admin-test.cjs`: passed on a local child server with disposable SQLite after synthetic account and site changes. Covered role filtering, owner-only publishing, draft isolation, version conflict, rollback and immediate staff revocation. The test restores the original public headline.
- Live Supabase security issue check: critical `rls_disabled_in_public` affects all nine `public.os_*` tables. Existing `os-db-bridge` function source also contains a hardcoded bridge secret and accepts arbitrary SQL. Secret value was not copied to Git or documentation. No production changes made.
