# Verified purchase reviews

Migration 027 adds one review per customer and product. Submission requires a verified customer account with a linked delivered order containing that product. Guest orders must first be linked using the existing private claim flow. Reviews remain private until moderated. Public output contains rating, text and date only.

The website calls the service-only submission RPC after identity and origin checks. A trusted staff gateway must authenticate its actor independently before calling commerce_review_queue_v1(actor, location, after) and commerce_review_moderate_v1(actor, review, decision). The queue is paginated by the last returned UUID. Both require an active reviews.moderate permission for the order location. Decisions are published or rejected and audited. No public moderation endpoint or automatic approval is enabled.

Apply the migration in authorized staging first. Verify account linking, delivered-order eligibility, cross-account denial, moderation permissions and public visibility before release. The isolated SQL and browser fixtures are synthetic.
