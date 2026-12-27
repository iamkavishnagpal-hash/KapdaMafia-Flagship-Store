# Release procedure

## Staging preparation

1. Obtain owner approval for a separate staging database and deployment. Confirm project ownership, take a backup and rehearse restoration. Never point preview tests at production.
2. Review all files in `supabase/migrations/` in timestamp order. The current set runs through 028. Apply only reviewed, unapplied migrations to staging with the normal migration history mechanism. Do not rerun the entire set against an existing database.
3. Run the isolated PostgreSQL suite using the disposable setup in `docs/SETUP.md`. Verify grants, RLS and cross-customer access in the actual staging project. Run the browser fixture, payment boundary and credential redirect tests.
4. Configure server secrets in the hosting secret store. Set the exact HTTPS `COMMERCE_PUBLIC_ORIGIN` and `NEXT_PUBLIC_SITE_URL`, database URL and service key. Keep keys out of source control and browser bundles. The example environment lists feature gates.

## Operational verification

- Import owner-approved catalog, prices, media and inventory through the authorized review process. Verify both storefronts and cache invalidation.
- Approve legal text, tax treatment, serviceable PINs, shipping price, reservation duration and store location. Keep checkout disabled until these are verified.
- Configure trusted ingress rate limits and monitoring. Schedule and monitor `node scripts/expire-reservations.cjs` with its opt-in flag. Verify reservation expiry and staff confirmation in staging.
- Use Razorpay test credentials and verify signed callbacks, webhooks, retries, reconciliation and refund review. Live payment mode requires separate explicit approval and live keys.
- Verify carrier signatures, delivery evidence, return eligibility and staff review. Configure and test the opt-in order-notice worker with an approved mail transport; no scheduler is installed by the app.
- Verify authentication, guest checkout, order tracking privacy, refunds, accessibility and mobile interactions against staging. Load-test only an explicitly approved staging origin using `scripts/load-public-catalog.cjs`. Record p95, errors, throughput and database utilization. Local fixture results do not establish production capacity.

## Release and rollback

Obtain explicit production approval after staging evidence and a backup/restore rehearsal. Enable features in stages. Monitor checkout errors, payment reconciliation, worker backlog and latency. If a gate fails, disable affected checkout/payment features and roll back application traffic to the last verified deployment. Use reviewed forward migrations or a tested restore procedure for database recovery. Never delete live orders or inventory as a routine rollback.
