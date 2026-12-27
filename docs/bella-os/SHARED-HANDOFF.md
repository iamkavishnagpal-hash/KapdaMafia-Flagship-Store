# BELLA OS shared changes

Base `f600b69`, branch `bella-os`.

| Contract | Change | Consumer impact and rollback |
|---|---|---|
| `src/proxy.ts` | The existing private route boundary includes `/api/business/*`. Production has an explicit loopback opt-in for local OS use. | Clients on the public storefront do not use this namespace. To close the local production listener, unset `BELLA_OS_PRIVATE_RUNTIME` and restart. |
| `vercel.json` | Automatic Git deployment is disabled for `bella-os`. | The rule names only this branch. Keep it while the OS is local-only. |
| `src/app/api/business/v1/catalog` | Compatible single-create path with shared validation and opening-stock posting. New scoped preview/commit endpoint. | No production migration or storefront call-site change. The import uses the existing idempotency and audit tables. |

No approved writer cutover yet. The storefront and BELLA databases remain distinct until the G4 contract and rollback plan are reviewed.
