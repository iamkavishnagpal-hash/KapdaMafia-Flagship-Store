# Proposed commerce payloads v1

These types specify the approval checkpoint. They are not deployed endpoints. Runtime schemas and migrations must be implemented and reviewed with the first vertical slice.

```ts
type ID = string;
type Instant = string; // ISO 8601 UTC
type Money = { amount: number; currency: 'INR' }; // integer paise
type Page<T> = { data: T[]; nextCursor: string | null };
type Result<T> = { data: T };
type Failure = { error: { code: string; message: string; requestId: ID } };
type Media = { url: string; alt: string; position: number };
type Variant = { id: ID; sku: string; size: string; color: string; price: Money; available: boolean };
type Product = { id: ID; slug: string; title: string; category: string; media: Media[]; variants: Variant[] };
type Balance = { variantId: ID; locationId: ID; onHand: number; reserved: number; available: number; version: number };
type CheckoutInput = {
  channel: 'website' | 'pos';
  items: { variantId: ID; quantity: number }[];
  locationId: ID;
  paymentMethod: 'prepaid' | 'cod' | 'store';
  shippingAddress?: { name: string; phone: string; line1: string; city: string; state: string; pincode: string };
};
type Checkout = { orderId: ID; total: Money; expiresAt: Instant; paymentSession?: { provider: string; reference: string; publicToken: string } };
type OrderStatus = 'pending' | 'paid' | 'processing' | 'dispatched' | 'delivered' | 'cancelled' | 'refunded';
type Order = { id: ID; status: OrderStatus; channel: string; total: Money; version: number; createdAt: Instant; items: { variantId: ID; title: string; quantity: number; unitPrice: Money }[] };
type Customer = { id: ID; displayName: string }; // additional PII requires a separate scoped contract
type Adjustment = { variantId: ID; locationId: ID; delta: number; reason: 'damage' | 'count_correction' | 'receipt'; expectedVersion: number };
type Fulfillment = { shipmentReference: string; expectedVersion: number };
type Refund = { paymentId: ID; amount: Money; reason: string; approvalId: ID };
type ReturnInput = { items: { orderItemId: ID; quantity: number }[]; reason: string };
type Analytics = { from: Instant; to: Instant; timezone: string; netProductSales: Money; tax: Money; shipping: Money };
type Event<T extends string, P> = {
  id: ID; type: T; version: 1; occurredAt: Instant; aggregateId: ID;
  aggregateVersion: number; correlationId: ID; payload: P;
};
type CommerceEvent =
  | Event<'order.created', { orderId: ID }>
  | Event<'order.status_changed', { orderId: ID; status: OrderStatus }>
  | Event<'inventory.reserved' | 'inventory.committed' | 'inventory.released', { variantId: ID; locationId: ID; quantity: number; reservationId: ID }>
  | Event<'payment.confirmed', { paymentId: ID; orderId: ID }>
  | Event<'refund.completed', { refundId: ID; paymentId: ID }>
  | Event<'shipment.updated', { shipmentId: ID; orderId: ID; status: string }>
  | Event<'return.updated', { returnId: ID; orderId: ID; status: string }>;
```

## Route bindings

- Catalog list: `Page<Product>`; detail: `Result<Product>`.
- Inventory: `Page<Balance>`; barcode: `Result<Variant>`.
- Checkout: `CheckoutInput` → `Result<Checkout>`. The authenticated channel determines allowed payment methods and location. Customer identity is taken from the server session.
- Orders: `Page<Order>` / `Result<Order>`; customers: `Page<Customer>`.
- Adjustments: `Adjustment` → `Result<{ id: ID; status: 'applied' | 'awaiting_approval' }>`.
- Fulfillment: `Fulfillment` → `Result<Order>`; returns: `ReturnInput` → `Result<{ id: ID; status: string }>`.
- Refund: `Refund` → `Result<{ id: ID; status: string }>`; analytics: `Result<Analytics>`.

List cursors are opaque, with a bounded limit. All mutations require idempotency keys. Validate quantities, money, permissions, allowed transitions and location on the server. Approval records must bind the exact action, actor, approver and expiry. Read endpoints must never expose provider secrets. Public tracking requires an authenticated owner or a scoped expiring token.

Open decisions: GST inclusive pricing and invoice rules, COD settlement, reservation expiry and late capture, return eligibility, payment/shipping providers and staff identity issuer. Block live checkout until resolved.
