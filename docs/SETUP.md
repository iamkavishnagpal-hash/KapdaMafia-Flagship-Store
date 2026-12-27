# Local setup
Use Node.js 20 or newer and run npm ci in the repository, then npm run dev -- --webpack. Open http://localhost:3000.

For local design QA only, set ENABLE_LOCAL_DESIGN_PREVIEW=true and open /design-preview on localhost. This route is unavailable in production. It contains a labeled, interactive six-step walkthrough and cannot place orders.

Run node --test tests/commerce.test.cjs and node scripts/qa-journey.cjs. The browser script uses installed Chrome on Windows or CHROME_PATH. It writes screenshots to artifacts/journey-qa.

Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server for catalog access. Never expose the service key to the browser. Checkout additionally requires COMMERCE_WEBSITE_LOCATION_ID, COMMERCE_SHIPPING_PAISE, COMMERCE_RESERVATION_MINUTES, COMMERCE_PUBLIC_ORIGIN, COMMERCE_TAX_INCLUSIVE_APPROVED=true and COMMERCE_CHECKOUT_ENABLED=true. Leave checkout disabled until release gates are met.

## Isolated commerce database tests

Use a disposable local PostgreSQL instance with a user permitted to create databases. The runner creates and drops a uniquely named test database on loopback. It never accepts a remote host. Install the test client outside the project with `npm install --prefix <temporary-directory> --no-save --ignore-scripts pg@8`, then set NODE_PATH to that directory's node_modules, KM_DISPOSABLE_PG=1 and KM_TEST_PG_PORT to the local port. Run `node scripts/test-commerce-postgres.cjs`. KM_TEST_PG_USER defaults to postgres. Supply PGPASSWORD through the environment if required.

Run `node scripts/qa-commerce-fixture.cjs` for the isolated browser fixture. It starts a loopback catalog stub and disables checkout. It requires Chrome or CHROME_PATH.

## Owner-curated homepage campaigns

After reviewing and applying migration 005 in staging, a trusted administrator can create a draft in `commerce.editorial_campaigns` referencing approved product media. The owner must review the headline, description, image and destination product. The administrator then calls `commerce.publish_editorial_campaign_v1(campaign_id, owner_id)` with the verified owner identity. Editing campaign content returns it to draft. The public projection rechecks product and media approvals and respects the optional schedule. No campaign is seeded.

## Reservation expiry worker

Run `node scripts/expire-reservations.cjs` from a trusted scheduled server environment after migration 006 and operational approval. Set COMMERCE_EXPIRY_WORKER_ENABLED=true, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server. Optional batch size and batch count are COMMERCE_EXPIRY_BATCH (1–1000) and COMMERCE_EXPIRY_MAX_BATCHES (1–10). The worker retries transient failures at most three times per batch and logs counts only. Schedule and monitor it before enabling checkout. The repository does not activate a scheduler.


## Customer return and exchange requests

Apply migration 007 only after staging review. Requests remain disabled until
`COMMERCE_CUSTOMER_REQUESTS_ENABLED=true`. An authorized operations workflow
must populate approved, enabled rows in `commerce.return_policies` and
verified delivery records in `commerce.delivery_evidence`. No policy or
delivery data is seeded. The customer supplies the private tracking reference
and can request an eligible item. Requests create an outbox event for staff
review. Approval, exchange fulfillment and refunds require separate authorized
operations workflows. Configure edge rate limiting before enabling the endpoint.


## Razorpay test lifecycle

Apply migrations through 009 to an isolated staging database. Configure the
existing checkout settings, a Razorpay test key and secret, a webhook secret,
and an approved service actor UUID. Set `COMMERCE_RAZORPAY_TEST_ENABLED=true`
only for authorized test environments. Live keys are rejected. Configure the
provider's `payment.captured` webhook to POST to
`/api/commerce/webhooks/razorpay` over HTTPS. The callback verifies the stored
provider order signature and fetches the captured payment. The webhook checks
the raw signature and fetches the payment before recording capture.

An uncertain provider-order creation is held for review. An operator must
compare the provider receipt (`km_` plus the order UUID without hyphens),
amount and currency before using the restricted binding function. Late captures
produce a review event and require an approved refund decision. No automatic
refund is issued. Monitor the outbox and reconcile provider records before
launch. Configure rate limiting, webhook retry handling and operational alerts.

Provider references
[Webhook events](https://razorpay.com/docs/webhooks/orders) and
[Payment retrieval](https://razorpay.com/docs/api/payments/fetch-payment-expanded-card).


## Customer accounts

Apply migration 010 after staging review. Configure the Supabase Auth URL and
public anon key, and set `COMMERCE_CUSTOMER_AUTH_ENABLED=true` only after
verifying the identity configuration. Registration is separately gated by
`COMMERCE_CUSTOMER_SIGNUP_ENABLED` and requires approved email delivery,
confirmation and redirect settings. Existing users must have a confirmed email.
Set `COMMERCE_PUBLIC_ORIGIN` to the HTTPS site origin. Cookies are HttpOnly,
SameSite=Lax and Secure on HTTPS. Configure edge rate limits for login,
registration and account mutations before enabling. Guests can shop without
an account. Linking an order requires its private tracking reference.

## Public support

Set the COMMERCE_SUPPORT_* and COMMERCE_STORE_* values only after the owner
verifies them. WhatsApp opens a customer-controlled conversation. No automated
messaging service is implied. The support page hides unconfigured details.


## Legal publication gate

Provide owner-approved text in COMMERCE_PRIVACY_POLICY and
COMMERCE_TERMS_OF_SALE, then set COMMERCE_LEGAL_POLICIES_APPROVED=true.
Checkout remains unavailable until these values and the other checkout
configuration are present. The public policy routes render the approved text.

The physical store page requires COMMERCE_STORE_PROFILE_APPROVED=true.
Verify address, hours, map URL and the rights to COMMERCE_STORE_IMAGE_URL and
COMMERCE_STORE_IMAGE_ALT before enabling it. Pickup and local delivery
enquiries appear only with their respective approval flags. These flags do
not enable checkout fulfillment options.

## Shipping serviceability

Checkout requires COMMERCE_SHIPPING_APPROVED=true, an explicit comma-separated
COMMERCE_SERVICEABLE_PINCODES list and a numeric COMMERCE_SHIPPING_PAISE.
The owner must verify coverage and the flat fee before enabling checkout.
Both COD and test prepaid revalidate the PIN and fee server-side. The browser
checks availability before enabling submission. This configuration does not
connect a carrier or validate the full street address. Refresh coverage when
carrier serviceability changes. Zone-specific pricing requires a future
approved shipping contract.

## Disposable PostgreSQL test harness

With PostgreSQL 17 binaries and the `pg` Node package available, set `KM_PG_BIN` to the bin directory and run `node scripts/test-ephemeral-postgres.cjs`. On this Windows workspace the bundled local binaries are detected automatically. If pg is installed in the local tools directory, set `NODE_PATH` to its node_modules path. The harness creates a temporary loopback-only cluster, applies the migrations, runs the SQL and concurrency tests, stops the server and removes its temporary directory. It never connects to a hosted database.

### Verified purchase reviews
Migration 027 enables moderated reviews for linked delivered orders. See commerce/VERIFIED_REVIEWS.md for the trusted staff gateway and staging verification requirements. No moderation endpoint is public.
