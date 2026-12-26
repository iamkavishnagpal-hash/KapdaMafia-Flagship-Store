# Refund boundary

Migration 012 prepares a refund against an approved return and captured Razorpay payment. An independent approver with location-scoped permission must approve the exact amount, shipping allocation, reason and order version. Refund amounts are capped against the returned line and captured payment. Shipping requires all items to have an approved return. The approver must verify physical receipt and policy eligibility before approval.

The trusted worker supports claim, resume and polling using test credentials only. An interrupted submission stays in submitting state. Resume uses the same Razorpay idempotency key and identical body. Provider responses must match the payment, amount, currency and intent receipt before reconciliation. A failed response requires review. Completed refunds emit one event.

No public endpoint or scheduler invokes this worker. Configure and authorize a staging worker before testing with provider test keys. Live refunds, COD reimbursement, exchange replacement and manual review procedures remain unconfigured. Review migrations against staging before applying them.

Provider reference: https://razorpay.com/docs/api/refunds/create-normal
