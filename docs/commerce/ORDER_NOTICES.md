# Transactional order email

Customers may optionally provide an email for their order confirmation and
private tracking reference. The checkout stores an encrypted payload in the
same transaction as the order. No marketing consent is implied.

Migration 022 adds a service-role-only queue. COD confirmations may be sent
after order receipt. Prepaid confirmations wait for a captured live payment.
Test payments never queue a notice. Cancelled or refunded queued notices are cleared.
The database stores no plaintext email or tracking token in the queue.

Before enabling `COMMERCE_ORDER_EMAIL_ENABLED`, provision a 32-byte random
base64 `COMMERCE_NOTICE_ENCRYPTION_KEY` in the server and worker secret stores.
Configure a trusted local sendmail-compatible MTA, an absolute
`COMMERCE_SENDMAIL_PATH`, a verified `COMMERCE_NOTICE_FROM` address and the
HTTPS `COMMERCE_PUBLIC_ORIGIN`. Supply the server-only Supabase service role
configuration to the worker. Verify delivery and retention in approved staging.

An authorized operator can run `node scripts/order-notice-worker.cjs --once`
with `COMMERCE_NOTICE_WORKER_ENABLED=true`. Schedule it separately only after
approval. A successful send means the local MTA accepted the message. An
interrupted or uncertain send requires review before any retry. Protect and
rotate encryption keys with queued payloads in mind. Sent and cancelled payloads
are cleared. Establish retention for review records before launch.

Run `node scripts/qa-order-notices.cjs` for offline encryption and header
checks. The disposable PostgreSQL suite covers queue atomicity, claim handling
and payment eligibility. The offline tests send no email.
