# Razorpay payment modes

The default is test mode. Online payment appears only when checkout configuration
and the corresponding provider credentials are available. Cash on delivery has
its own checkout approval requirements.

Live mode requires `COMMERCE_PAYMENT_MODE=live`,
`COMMERCE_LIVE_PAYMENTS_APPROVED=true`, an HTTPS
`COMMERCE_PUBLIC_ORIGIN`, live Razorpay credentials, a webhook secret and a
payment actor ID. All existing checkout, shipping, tax and legal approval gates
still apply. Store secrets only in the server environment.

Migration 020 records the mode on each payment attempt. Existing attempts are
classified as test. Review the migration and apply it to an approved isolated
staging database first. Use separate databases and credentials for test and
live environments. Configure the signed `payment.captured` webhook for the
matching environment and verify callback, retry and reconciliation behaviour.

Refunds require an approved canonical refund intent. The trusted worker exposes
`processLiveRefund` only when
`COMMERCE_RAZORPAY_REFUNDS_LIVE_APPROVED=true`,
`COMMERCE_PAYMENT_MODE=live` and live credentials are present. It checks the
recorded payment mode before claiming an intent. No public worker endpoint or
scheduler is enabled. Set up a separately authorized worker and operational
review before enabling refunds.

Run `node scripts/qa-razorpay-modes.cjs` for offline provider checks and the
disposable PostgreSQL test suite for mode isolation. These checks make no real
payments. Provider staging verification and owner approval remain necessary
before a production release.
