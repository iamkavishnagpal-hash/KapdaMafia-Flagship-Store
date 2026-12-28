# Carrier tracking

Migration 021 adds a signed, normalized tracking receiver and extends private
order tracking with the latest carrier update. It does not create shipments or
purchase labels. A provider-specific adapter and its credentials must be
approved and configured before a carrier can send updates.

For a new shipment, the trusted staff gateway calls
`commerce_dispatch_carrier_v1` with the authenticated actor, idempotency key,
order, version, approval, carrier slug and reference. The independent dispatch
approval payload contains `carrier` and `shipmentReference`. Existing manual
shipments can be linked with `commerce_bind_carrier_v1`, using a separate
`bind_carrier` approval and location-scoped execute and approve permissions.
The reference must match the dispatched shipment. Neither function is public.

Configure `COMMERCE_CARRIER_WEBHOOK_SECRETS` as a server-only JSON map from
approved carrier slugs to independent secrets of at least 32 characters. The
trusted adapter posts UTF-8 JSON to
`/api/commerce/webhooks/carrier/{carrier}` with `reference`, `eventId`,
`status` and `occurredAt` in UTC ISO format. Supported statuses are
`in_transit`, `out_for_delivery`, `delivered` and `exception`.

Set `x-km-timestamp` to Unix seconds and `x-km-signature` to the lowercase hex
HMAC-SHA256 of the UTF-8 carrier slug, a period, the timestamp, a period and
the exact raw body bytes. The receiver permits five minutes of clock skew.
Retries must preserve the event ID and payload and can use a fresh signature.
Conflicting events are rejected. Older events are retained without replacing
the latest update.

Carrier-reported delivery remains separate from the approved order delivery
command. Staff must verify evidence and approve the existing `deliver`
command to finalize the order. Monitor failed webhook deliveries and outbox
events in the approved staging environment before enabling the adapter.

Run `node scripts/qa-carrier-tracking.cjs` and the disposable PostgreSQL suite
for signature, approval, replay and private tracking checks.
