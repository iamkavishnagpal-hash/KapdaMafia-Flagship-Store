# Current checkpoint

Collection refinements now use published variant sizes, colours, fit and stock. Filter combinations match the same variant. Fifteen commerce unit tests and the isolated browser journey passed, including filter application and 48 viewport checks.

Private customer return and exchange request boundary implemented with owner-approved policy and delivery evidence gates, idempotency and an outbox event. Seven migrations and SQL assertions passed in isolated PGlite. Checkout refresh recovery now reuses the private idempotency reference without storing address data. Eight migrations passed isolated PGlite SQL assertions; browser tests covered interrupted and recovered checkout. Test-key-only Razorpay reservation, signature verification, authoritative capture and review handling are implemented. Customer account authentication, private profiles, addresses, paginated order history and wishlist synchronization are implemented behind opt-in configuration. Product cards now support approved front/back media, touch and keyboard controls. Legacy sample lookbook, fit, store and legal routes were replaced with approved-data views or explicit unavailable states. Next coordinate staff fulfillment/review contracts and verify staging integrations. Staging review and policy approval remain required.

W1 owner-curated campaign projection, modern editorial journey, catalog search, published-category filters, local recently viewed history, checkout summary, cart restoration and tracking presentation are implemented. W2 guarded COD and editorial migrations passed isolated PostgreSQL 17.9 tests, including concurrent reservation and idempotency checks. The opt-in expiry worker and migration also passed isolated tests. Staging verification remains pending.

Scoped TypeScript, fourteen commerce unit tests and browser walkthroughs at eight widths passed. A separate isolated browser fixture verified the real catalog, product, wishlist, bag, disabled checkout, recently viewed and tracking UI, including 48 actual-route viewport checks. Intercepted checkout tests also cover price changes, retry and confirmation. Fixtures are never published.

A test-key-only Razorpay adapter and signature validators have unit coverage. No provider calls or live payments were made.

Next reconcile migrations with the staging database and obtain the operational approvals listed in BLOCKERS.md before enabling COD. W3 provider integrations and W4 fulfillment remain pending.

Staff fulfillment commands and shipment tracking are implemented behind a service-role boundary with separate approver checks. See commerce/STAFF_COMMANDS.md. Staff gateway and staging integration remain pending.

Refund intent, approval and reconciliation boundaries and a disabled-by-default Razorpay test worker are implemented. See commerce/REFUNDS.md. No live provider calls were made.

Curated social features now link approved product media to owner-reviewed Instagram reels per storefront. See commerce/SOCIAL_FEATURES.md.

The physical store visit page now uses an explicitly approved profile for directions, hours, photography and service enquiries.

Published product metadata, structured data, canonical URLs and sitemap/robots routes are implemented. Preview indexing is disabled.

Checkout now requires owner-approved PIN coverage and checks shipping availability before submission. Both payment paths revalidate coverage server-side.

Shopping journey checkpoint — shared store breadcrumbs and transaction-stage navigation implemented. Production build, scoped lint and isolated Chromium journey passed. Next action: verify the approved catalog and payment/shipping providers in an authorized staging environment.

## Shopping journey preview checkpoint

- Separated the editorial campaign and shoppable showroom, with new drops visible before category tiles.
- Preview checkout now supports contact verification, address, payment choice, editable review, coupon totals and a locally stored demo receipt. Buy Now preserves the existing bag. No contact or address is stored in the demo receipt.
- Demo tracking displays the itemized receipt on the same device. This remains an isolated preview, not a payment or fulfillment integration.
- Preview build, scoped TypeScript/ESLint and Chromium journey tests passed at 320, 390, 430, 768, 1440 and 1920px. Tests cover invalid OTP, coupon, review, confirmation, tracking and Buy Now.
- Production gateway uses illustrated wayfinding unless concept artwork is enabled in a preview. Approved commercial campaign assets, staging provider verification and launch gates remain outstanding.
