# Staff fulfillment commands

Migration 011 adds a service-role-only command boundary for COD confirmation and cancellation, dispatch, delivery evidence, and return review. It uses the canonical orders, stock balances and ledger. Tracking exposes the recorded shipment reference and delivery time.

The trusted gateway must authenticate the staff member and derive the actor ID from that identity. Provision location-scoped execute and approve permissions independently. A different authorized approver must issue a short-lived approval bound to the actor, order, action, version and exact payload. Commands lock the order, validate transitions, consume the approval and store an idempotent receipt and outbox events atomically.

The gateway, approval issuer and staff permission provisioning are not connected to Mafia OS yet. Never expose the service-role credential to a browser. Refund execution and carrier integrations require separate approved integrations. Review the migration against staging before applying it.

Migration 028 adds a service-only fulfillment approval issuer and a scoped order view. A trusted server can run `node scripts/staff-fulfillment.cjs inspect ORDER_UUID`. Set COMMERCE_STAFF_FULFILLMENT_ENABLED=true and the same server-only Supabase and staff token variables documented in VERIFIED_REVIEWS.md. Provision execute.ACTION and approve.ACTION permissions independently for the order location.

For approval and execution, create a private JSON file with orderId, executorId, approvalId, commandKey, action, version and payload. Generate fresh UUIDs for approvalId and commandKey and retain them for retries. The independent approver runs `node scripts/staff-fulfillment.cjs approve FILE.json` after reviewing the exact payload. The executor runs `node scripts/staff-fulfillment.cjs execute FILE.json` within five minutes. The server verifies each identity; the database binds and consumes the approval. Retry an uncertain execution with the identical file. Do not reuse the key for another action. Supported actions are confirm_cod, cancel_cod, dispatch, deliver and review_return. Refunds and carrier binding require their separate approval flows.

This manual gateway remains disabled by default. Staff permission provisioning and authorized staging verification are required before use. Test identity handling with `node --test scripts/test-staff-fulfillment.cjs`.

### Carrier binding

Migration 030 adds independent approval for binding an existing dispatched shipment. Enable `COMMERCE_STAFF_CARRIER_ENABLED=true` only in the trusted staff CLI environment. Use `action: bind_carrier` with payload `{"carrier":"carrier-slug","shipmentReference":"existing-reference"}`. The approver issues approval, then the designated executor runs the same command with the approval ID and a unique command key. Both identities require location-scoped permissions. No carrier API call is made by this command.
