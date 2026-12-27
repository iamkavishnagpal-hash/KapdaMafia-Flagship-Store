# BELLA OS — working state

Branch `bella-os`, checkpoint based on `f600b69`. The implementation is a local development milestone with synthetic fixtures.

## Completed and verified

- First-owner bootstrap, explicit local demo, role-scoped navigation, catalog import preview and atomic opening-stock posting.
- Independent cashier processes competing for one remaining unit produce one posted sale and one 409 insufficient-stock response. A fresh process reopened the same database and reconciled the invoice, payment, stock movement, journal, daily report and idempotent replay. Run `node scripts/run-bella-ts.cjs scripts/test-bella-pos-race.ts`.
- Quote verification binds the persisted pricing snapshot and location to the sale. The existing G2 test covers changed supply type and location.
- Synthetic browser flow verified catalog preview and commit, POS quote and replay, report, backup, and business isolation at 390, 768 and 1440 pixels. Mobile screenshot visually reviewed. A production build passed before the latest quote validation change; rerun it before release.
- Offline restore test passes against a disposable snapshot. Local snapshots remain plaintext and require an encrypted backup and recovery design.

## Remaining work

The test proves independent process/database restart, not a full application server restart, browser cache reset, or physical-device test. Storefront and OS still have separate inventory authorities. Shared commerce integration, complete accounting, staff administration, website studio, local model/voice, durable automation, coffee recipes, secure LAN deployment, encrypted recovery, accountant review and owner acceptance remain open. Do not use this checkpoint for live financial operations.

The locked dependencies and known cost boundaries are documented in `DEPENDENCIES-AND-COSTS.md`. A full transitive, binary, asset, license and network-independence audit is pending. The requested starred repository collection could not be retrieved by the research tool; collection membership and upstream security/license reviews remain unverified.

Keep storefront work, local data, credentials, generated assets and unrelated uncommitted files out of the BELLA checkpoint. The next technical task is a server-restart and second-client end-to-end durability test, followed by a reviewed canonical stock contract.
