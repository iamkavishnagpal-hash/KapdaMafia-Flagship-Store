# Verified purchase reviews

Migration 027 adds one review per customer and product. Submission requires a verified customer account with a linked delivered order containing that product. Guest orders must first be linked using the existing private claim flow. Reviews remain private until moderated. Public output contains rating, text and date only.

The website calls the service-only submission RPC after identity and origin checks. A trusted staff gateway must authenticate its actor independently before calling commerce_review_queue_v1(actor, location, after) and commerce_review_moderate_v1(actor, review, decision). The queue is paginated by the last returned UUID. Both require an active reviews.moderate permission for the order location. Decisions are published or rejected and audited. No public moderation endpoint or automatic approval is enabled.

Apply the migration in authorized staging first. Verify account linking, delivered-order eligibility, cross-account denial, moderation permissions and public visibility before release. The isolated SQL and browser fixtures are synthetic.

For a trusted server operator, scripts/staff-reviews.cjs provides a manual gateway. Set COMMERCE_STAFF_REVIEW_ENABLED=true, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY and COMMERCE_STAFF_ACCESS_TOKEN in the server environment. Use a short-lived access token for the staff member. Provision reviews.moderate for that verified identity and location separately. Never put tokens in command arguments or browser code.

Run `node scripts/staff-reviews.cjs queue LOCATION_UUID [AFTER_UUID]` to inspect pending reviews and `node scripts/staff-reviews.cjs decide REVIEW_UUID published|rejected` to record an explicit decision. The server verifies the identity with Auth and the database enforces location permissions. Remove the token after use. Review content may contain personal information, so keep terminal output private. Test with `node --test scripts/test-staff-reviews.cjs` before staging.
