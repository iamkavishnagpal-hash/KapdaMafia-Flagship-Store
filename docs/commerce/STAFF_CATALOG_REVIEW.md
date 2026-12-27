# Staff catalog review contract

The shared commerce API exposes POST /api/commerce/staff-catalog. It requires a verified customer session, same-origin request, and active database permissions `catalog.publish` and `catalog.stock` for the specified location. Provision these permissions only for an authorized owner through a trusted administrator. They are not granted automatically.

All actions use JSON. The actor is derived from the verified session. Client-supplied actor IDs are ignored.

- `list` takes `locationId` and optional `after` slug. Returns up to 100 drafts ordered by slug.
- `inspect` takes `locationId` and `productId`. Returns the full draft snapshot, including variants, media and existing balances.
- `prepare` takes `locationId`, `productId` and `stock`, an array of objects with `variantId` and integer `onHand`. Every variant must appear exactly once. No existing balances may exist for this draft. Returns `requestId`, `expiresAt`, the exact `snapshot` and `stock`.
- `confirm` takes `requestId` and `confirmed: true`. The same actor must still have both permissions. The request expires after ten minutes and fails if the draft changed. A repeated successful confirmation returns the original publication receipt.

The owner interface must show all product details, prices, photographs, rights declarations and initial stock from the prepared snapshot before asking for explicit confirmation. Never auto-confirm. Confirmation records the approvals, initial inventory ledger and audit event atomically. It invalidates the public catalog cache. Editing already published stock or prices requires a separate authorized workflow.

The local stack does not provide Supabase Auth. Test the authenticated HTTP path against an authorized staging Auth project before release. The PostgreSQL tests cover permission denial, revocation, changed drafts, stock and idempotency.
