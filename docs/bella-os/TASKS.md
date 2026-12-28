# BELLA OS delivery queue

| Gate | Task | Status | Acceptance |
|---|---|---|---|
| G0 | Take inventory of existing branch, local changes, and public artifacts | Done | Base and risks in [state](STATE.md) |
| G1 | Bootstrap an empty local retail workspace and separate demo | Implemented | CLI integration and authenticated local browser |
| G2 | Import catalog and opening stock with preview, replay, and lineage | Implemented | A02 import suite and browser |
| G2 | Quote, POS sale, invoice/payment, ledger, daily report | Existing implementation, regression tested | G2 suite; browser verifies compiled route integration |
| G2 | Restore a verified snapshot into an isolated SQLite file | Implemented | Restore suite and offline restore drill |
| G2 | Race independent cashier processes for the last unit and reopen the database | Verified | `scripts/test-bella-pos-race.ts` |
| G2 | Recheck sale through a server restart with an independent client | Verified | `scripts/test-bella-http-restart.cjs` |
| G2 | Verify browser cache reset and physical-device restart | Pending | A08 user-device evidence |
| G2 | Implement date-scoped daily close with returns, tenders and timezone | Partial | Multi-day fixtures and integrated browser pass. Accountant and drawer reconciliation review remain open. |
| G3 | Validate actual billing and accounting workflows against approved exports | Pending | A22 and accountant acceptance |
| G4 | Agree on the canonical commerce owner and implement staged shared-stock contract | Pending | A07 and A13; two runtime builds |
| G7 | Benchmark a local LLM and wire governed voice and sources | Pending | A14 and A15 with real model/runtime |
| G9 | Consume coffee ingredients by recipe and record waste | Pending | A17. Existing RoastLab fixture verifies tenant isolation only. |
| G11 | Review private hosting, migration, recovery, and hardware | Pending | A18–A22 release evidence |
