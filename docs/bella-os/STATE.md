# BELLA OS — working state

Branch `bella-os`, checkpoint based on `f600b69`. The implementation is a local development milestone with synthetic fixtures.

## Completed and verified

- First-owner bootstrap, explicit local demo, role-scoped navigation, catalog import preview and atomic opening-stock posting.
- Independent cashier processes competing for one remaining unit produce one posted sale and one 409 insufficient-stock response. A fresh process reopened the same database and reconciled the invoice, payment, stock movement, journal, daily report and idempotent replay. Run `node scripts/run-bella-ts.cjs scripts/test-bella-pos-race.ts`.
- Quote verification binds the persisted pricing snapshot and location to the sale. The existing G2 test covers changed supply type and location.
- Synthetic browser flow verified catalog preview and commit, POS quote and replay, report, backup, and business isolation at 390, 768 and 1440 pixels. Mobile screenshot visually reviewed. A production build passed before the latest quote validation change; rerun it before release.
- Offline restore test passes against a disposable snapshot. Local snapshots remain plaintext and require an encrypted backup and recovery design.

## Remaining work

The HTTP restart regression now verifies a sale across a clean Next server restart, with a fresh independently authenticated client and idempotent replay. Browser cache reset and physical-device testing remain open. Storefront and OS still have separate inventory authorities. Shared commerce integration, complete accounting, staff administration, website studio, local model/voice, durable automation, coffee recipes, secure LAN deployment, encrypted recovery, accountant review and owner acceptance remain open. Do not use this checkpoint for live financial operations.

The locked dependencies and known cost boundaries are documented in `DEPENDENCIES-AND-COSTS.md`. A full transitive, binary, asset, license and network-independence audit is pending. The requested starred repository collection could not be retrieved by the research tool; collection membership and upstream security/license reviews remain unverified.

Keep storefront work, local data, credentials, generated assets and unrelated uncommitted files out of the BELLA checkpoint. The next technical task is a server-restart and second-client end-to-end durability test, followed by a reviewed canonical stock contract.

## In progress

Business onboarding now wraps business, location, membership, accounts and audit event in one SQLite write transaction. The injected-failure regression test passed and is recorded in `scripts/test-bella-business-create.ts`. The HTTP server-restart durability test passed with a disposable database. Run `node scripts/test-bella-http-restart.cjs`. The latest implementation checkpoint includes atomic workspace creation and the HTTP restart regression.

Business creation rollback regression passed using a synthetic late audit-write failure; no partial business, location, membership, account or audit rows remained. The existing daily report aggregates all-time sales, not a day, and excludes returns and expenses from its sales summary. UI and BELLA text now disclose this; date-scoped close and reconciliation remain pending.
