# Decisions
- The referenced Kapda Mafia crest informs a black, oxblood and antique-gold identity. Dark is the default with a persisted light alternative. The crest anchors the home until approved campaign media exists.
- CSS modules keep journey styles scoped. Reduced motion and keyboard focus are supported.
- Subjective design feasibility scores are impact 4, fit 5, feasibility 5, performance 5, consistency risk 2, giving 17. Validate with customer testing.
- Catalog and checkout share PostgreSQL records. Prices and stock are verified in the database. Browser prices are estimates.
- Guest tracking uses a random private capability stored only as a hash on the server. Never put it in a URL or logs.
- Antigravity owns OS code. Coordinate contract changes before consuming new RPCs.

## Candidate payment adapter

A Razorpay test-key-only order client and signature validators are available for isolated development. The checkout signature uses the stored provider order ID, and webhook verification uses raw bytes. Provider selection, credentials, durable payment binding, webhook idempotency, reconciliation and release approval remain outstanding. No live payment route is enabled.

Reference [Razorpay integration steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps) and [webhook guidance](https://razorpay.com/docs/webhooks/orders).
