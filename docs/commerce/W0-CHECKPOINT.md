# W0: Commerce architecture checkpoint

Status: proposed for owner and Antigravity approval. No live integrations or migrations have been activated.

## Evidence and scope

- `AGENTS.md` requires reading installed Next.js guides before code changes. The requested `docs/agent-briefs/CODEX_WEBSITE_MASTER.md` is missing locally and returned 404 on the repository default branch. `BUILD_SPEC.md` supplies the available product requirements; reconcile the master brief when supplied.
- The checkout contains pre-existing uncommitted storefront and OS work. Preserve it; review and commit ownership separately. The named Codex remote branch contains commerce types and an inventory interface, whose persistence methods throw.
- `src/services/catalog.ts` and `conciergeSearch.ts` use `MOCK_PRODUCTS`; `src/services/database.ts` contains seeded records. `schema.sql` contains product seeds and defaults payment status to confirmed. No seed is evidence of owner approval.
- `src/services/inventory-actions.ts` and `jarvis-actions.ts` operate on OS mock data. Do not use them as commerce endpoints. Environment placeholders in `.env.example` do not establish working provider connections.

## Architecture

Public website and staff/channel clients call a single versioned Commerce API. Server-side services own validation, authorization and PostgreSQL transactions. PostgreSQL is the canonical catalog, order and inventory store. Inventory balances are projections of an append-only ledger; active reservations reduce availability. Payments, shipment providers and channel adapters communicate through verified webhooks and a transactional outbox. Workers retry idempotently and expose failed jobs for review.

Checkout prices and tax are calculated on the server from approved variants and rules. Reserve stock under row locks in stable order, create a pending order, and commit before contacting a payment provider. Verify signed callbacks and reconcile payment status before capture/commit; release expired reservations and handle late payment explicitly. Refunds and stock returns are separate, authorized operations. Never trust client prices or a browser payment success message.

Use a self-hostable PostgreSQL deployment and standard HTTP contracts. Provider credentials stay on the server. Public catalog reads expose only published, owner-approved products, prices and media. Staging must use isolated credentials and data.

## Proposed relational schema

All IDs are UUIDs; timestamps are UTC. Money is integer paise with currency INR. Use foreign keys, unique constraints and checks; migrations require review and a backup plan.

| Table | Core columns and constraints |
| --- | --- |
| products | id, slug unique, title, publication_status, approved_by, approved_at, version |
| product_variants | id, product_id FK, sku unique, barcode unique nullable, size, color, price_paise >= 0, currency, price_approved_at, version |
| product_media | id, product_id FK, storage_key, alt, position, approved_at |
| locations | id, name, active |
| inventory_balances | variant_id + location_id PK, on_hand >= 0, reserved >= 0, version; reserved <= on_hand |
| inventory_reservations | id, order_id FK, variant_id, location_id, quantity > 0, status, expires_at |
| inventory_ledger | id, variant_id, location_id, signed_quantity, reason, reference_id, actor_id, created_at; append only |
| customers | id, identity_subject unique nullable, contact fields; restricted access |
| orders | id, customer_id nullable, channel, status, currency, subtotal_paise, discount_paise, tax_paise, shipping_paise, total_paise, version |
| order_items | id, order_id FK, variant_id FK, SKU/title/price/tax snapshots, quantity > 0 |
| order_addresses | order_id FK, kind, encrypted address payload |
| order_status_history | id, order_id FK, previous_status, next_status, actor_id, created_at |
| payments / payment_transactions | id, order_id FK, provider, provider_reference unique, amount_paise, status; transactions immutable |
| refunds | id, payment_id FK, amount_paise > 0, status, provider_reference unique nullable, approved_by |
| shipments / shipment_events | id, order_id FK, provider, tracking_reference, status; events keyed by provider event ID |
| return_requests / return_items | id, order_id FK, status, reason; item FK, quantity, inspection result |
| staff_permissions | subject_id, permission, location_id; unique scoped grant |
| idempotency_keys | actor_id + operation + key unique, request_hash, response_status, response_body, expires_at |
| outbox_events / webhook_receipts | event ID unique, payload, retry state; webhook provider + event ID unique |
| audit_logs | id, actor_id, action, resource_id, correlation_id, outcome, created_at; append only |

Reservation updates and ledger commits must be atomic and reject negative availability. Enforce order state transitions and refund ceilings under locks. Retain immutable financial snapshots; restrict and expire personal data according to an agreed retention policy.

## Proposed HTTP contract v1

JSON; prefix `/api/commerce/v1`. IDs opaque strings, amounts integer paise, timestamps ISO 8601 UTC. List responses use `{ data: [], nextCursor: string | null }`; single responses `{ data: ... }`. Errors: `{ error: { code, message, requestId } }`; 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict, 422 invalid, 429 throttled, 503 unavailable. No sensitive details in errors.

| Method and path | Authorization / behavior |
| --- | --- |
| GET `/catalog/products`, GET `/catalog/products/:slug` | Public; published approved records only; cursor, search, category filters |
| GET `/inventory?variantId=&locationId=` | `inventory:read`; scoped balances and version |
| GET `/variants/by-barcode/:barcode` | `pos:operate`; scoped lookup |
| POST `/checkout/sessions` | Customer or `pos:operate`; server calculates total and reserves stock; idempotency key required |
| GET `/orders/:id` | Owner of order or `orders:read` with scope; never expose another customer's order |
| GET `/orders`, GET `/customers` | `orders:read` / `customers:read`; scoped cursor pages, minimized PII |
| POST `/orders/:id/fulfillment` | `orders:write`; validated transition, version and idempotency key |
| POST `/inventory/adjustments` | `inventory:write`; reason, delta, location, version, approval for high impact |
| POST `/orders/:id/returns`, POST `/refunds` | Authorized return or refund permission; eligibility and human approval for refunds |
| GET `/analytics/summary` | `analytics:read`; profit requires `profit:read`; explicit date range and timezone |

Mutations require authenticated actor, scoped authorization, validated payload, audit correlation and `Idempotency-Key`. Reusing a key with a different payload returns 409. Staff identity and permissions must be verified server side. Define exact request/response schemas and token issuer/audience with Antigravity before enabling staging. Provider webhooks use separate signature verification, replay protection and reconciliation.

## Event contract

Envelope: `{ id, type, version: 1, occurredAt, aggregateId, correlationId, payload }`. Publish via transactional outbox; consumers deduplicate by ID and tolerate retries and out of order delivery. Proposed types: `order.created`, `order.status_changed`, `inventory.reserved`, `inventory.committed`, `inventory.released`, `payment.confirmed`, `refund.completed`, `shipment.updated`, `return.updated`. Payloads contain entity IDs, status or quantity and aggregate version; omit customer contact and payment secrets. Sign external deliveries and record delivery attempts.

## Ownership and approval

Codex owns `src/app` customer routes, `src/lib/commerce`, commerce persistence/migrations, shared API handlers, event schemas and provider adapters. Antigravity owns private OS UI, Jarvis, knowledge and automation orchestration in `os-platform` on `os/*` branches. Changes to shared contracts require both owners' review. Keep OS tools behind the same scoped API; no direct writes or second inventory/order store. Existing mixed changes require coordinated review before merge.

Approval requested: schema and transaction boundaries, endpoint and permission names, event envelope, ownership and staging identity. Next milestone: W1, implement approved catalog read path and publication gate, then transactional checkout as a separate slice.
