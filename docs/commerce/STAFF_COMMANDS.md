# Staff fulfillment commands

Migration 011 adds a service-role-only command boundary for COD confirmation and cancellation, dispatch, delivery evidence, and return review. It uses the canonical orders, stock balances and ledger. Tracking exposes the recorded shipment reference and delivery time.

The trusted gateway must authenticate the staff member and derive the actor ID from that identity. Provision location-scoped execute and approve permissions independently. A different authorized approver must issue a short-lived approval bound to the actor, order, action, version and exact payload. Commands lock the order, validate transitions, consume the approval and store an idempotent receipt and outbox events atomically.

The gateway, approval issuer and staff permission provisioning are not connected to Mafia OS yet. Never expose the service-role credential to a browser. Refund execution and carrier integrations require separate approved integrations. Review the migration against staging before applying it.
