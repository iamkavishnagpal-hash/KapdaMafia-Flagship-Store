# W0 requirements and build status

| Requirement | Evidence / status | Next gate |
| --- | --- | --- |
| Customer discovery | Existing routes and cinematic UI; catalog imports mock products | Owner-approved catalog and media, publication gate |
| Inventory | Interface exists on Codex branch; persistence throws; SQL has mutable stock | Approved ledger and concurrency transactions |
| Checkout and payments | `src/app/checkout/page.tsx` generates a random ID, marks success and clears the cart locally; no order or payment is created by that handler | Signed webhooks, server pricing, idempotency, test credentials |
| Orders and tracking | UI and SQL scaffolding; SQL defaults to confirmed payment | Verified ownership, status history, shipment adapter |
| Returns and refunds | Requirements in build spec | Eligibility, approval and provider reconciliation |
| Security | RBAC type on Codex branch; existing OS mock actions | Verified identity, scoped permissions, audit and rate limiting |
| Channels and AI | Interfaces or mock services exist | Approved credentials, scoped tools and separate workflows |
| Design and accessibility | Existing premium storefront and responsive routes | Preserve working UI; validate keyboard, mobile and reduced motion |

See [architecture checkpoint](W0-CHECKPOINT.md) for proposed contracts and ownership. No deployment, live transaction, catalog publication or migration is authorized by this checkpoint.

## Checks

- `npx tsc --noEmit --incremental false`: passed.
- `npm run lint`: failed with 57 errors and 127 warnings across the current mixed working tree. Examples include forbidden CommonJS imports in capture scripts, unescaped JSX text and explicit `any` types. One error is in the separately added OS server.
- `npm run build`: failed because Turbopack could not create a Windows junction under `.next` (access denied, OS error 5).
- `npx next build --webpack`: failed because Google Fonts requests could not resolve `fonts.googleapis.com` (`ENOTFOUND`). Use locally hosted fonts for a network independent build.
- No existing automated commerce test script is defined in the root `package.json`. No live provider calls were made.
