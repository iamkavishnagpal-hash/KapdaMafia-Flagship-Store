# Release procedure
1. Obtain owner approval and back up the canonical database. Review migrations against the existing schema in an isolated staging database.
2. Apply migrations 001–003 in order. Run psql with -v disposable_db=1 -f supabase/tests/commerce_checkout.sql against a disposable database only.
3. Configure server secrets, the public origin, rate limiting and a trusted scheduled worker for commerce.expire_pending_orders_v1. Implement authenticated staff confirmation and verify reservation lifecycle before enabling checkout.
4. Verify real approved catalog, payment and shipping integrations in staging. Run browser and security tests. Obtain explicit production approval.
5. Roll back application traffic and disable checkout if verification fails. Restore a tested backup or use reviewed forward migrations. Never drop live order or inventory records as a routine rollback.
