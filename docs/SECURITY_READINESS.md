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
