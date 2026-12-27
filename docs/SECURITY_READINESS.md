# Commerce security and capacity readiness

## Verified locally
- Chromium touch viewport checks covered clothing, footwear, collection, product, bag, checkout and tracking at 390 × 844. Both store-selection reactions and navigation passed in an isolated fixture.
- Cross-origin tracking POST was rejected with 403. Storefront response headers include nosniff, frame denial, a restricted base URI and object policy, HSTS and a referrer policy.
- Existing commerce writes use server-side validation and transactional RPCs. Customer tracking requires an order reference and secret token. Staff commands require database permissions and approval records.
- TypeScript passed for the scoped website configuration. These checks do not constitute a penetration test.

## Database connection
The existing Supabase connector and PostgreSQL migrations are the canonical backend. The connected Supabase project inspected was inactive; ownership by this website could not be established. No production database was changed. Configure a verified, isolated staging project first, apply reviewed migrations there and set the server-only service-role secret and public URL through the hosting secret settings. Enable checkout only after approved catalog, stock, policies and payment checks. Set COMMERCE_PUBLIC_ORIGIN to the exact HTTPS deployment origin. Never paste secrets into source control or chat.

## Release gates
- Verify RLS, grants, staff identity and approvals against the actual staging database. Run database security advisors, authorization and cross-customer tests, credential rotation and backup/restore drills.
- Configure trusted ingress rate limits and bot protection for authentication, checkout, tracking and AI. Database-backed Bella budgets cap inference, but do not provide per-client abuse protection. Add monitoring and alerting. Review a full nonce-based CSP against payment integrations before release; current CSP is deliberately limited to base, object and frame ancestors.
- 20,000 visits/hour averages 5.56 visits/second, with potentially much higher request bursts. Run authorized staging load tests with representative browse, cart and checkout traffic; measure p95/p99, errors, connection saturation and inventory consistency. Verify hosting quotas and cost. Capacity has not been demonstrated.
- Verify real payment signatures, webhooks, reconciliation and fulfillment in sandbox. Obtain owner approval for production release and real assets. No system can guarantee immunity from hacking.
## Request budgets and public cache
- Migration 024 adds atomic shared per-minute global and per-subject budgets for login, signup, session validation, tracking and checkout. Subjects are HMACs, and production fails closed without COMMERCE_ABUSE_HMAC_SECRET (at least 32 random characters). Apply migration before enabling traffic. Fixed global limits require tuning against measured demand.
- These limits protect expensive downstream actions. They do not replace trusted ingress IP limits, bot controls or DDoS protection. The global counters can become contention points under bursts.
- Approved public storefront and unfiltered collection snapshots are cached for at most 15 seconds. Checkout and private data remain uncached. An authenticated POST to /api/commerce/catalog-revalidate invalidates immediately. Sign timestamp in Unix seconds, a period and the exact request body using HMAC-SHA256 with COMMERCE_REVALIDATION_SECRET. Send lowercase hex in x-commerce-signature and the timestamp in x-commerce-timestamp. Configure the authorized publisher to call it after changes; this integration is not yet connected.
- PostgreSQL WASM verified migration 024 limits and grants. A disposable PostgreSQL 17.9 instance also passed all 24 migrations, commerce SQL assertions and concurrent reservation, idempotency and request-budget tests. Production contention and staging load remain unverified.
- Local Chromium scroll samples at 390px and 1440px measured p95 17ms frame intervals. This emulated fixture does not establish real-device performance.

## Optimized local production verification
- Locked dependencies installed locally; the full webpack production build and TypeScript passed.
- An isolated HTTPS upstream fixture verified public cache hits and signed invalidation in next start.
- Six local browse journeys per second for 10 seconds produced 120 requests, p95 137ms, zero errors. The fixture has no real database, media delivery or checkout load. It does not establish production capacity.
- The earlier development-server run measured p95 5356ms across 180 requests. Development compilation makes that result unsuitable for production sizing.
- The local production cache test can be repeated after a build using scripts/qa-production-cache.cjs with KM_QA_TLS_CERT and KM_QA_TLS_KEY pointing to a disposable local certificate and key. Set KM_NEXT_DIST_DIR to the build directory. KM_LOAD_BENCH=1 enables the short local benchmark.
