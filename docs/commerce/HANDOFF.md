# Kapda Mafia website handoff

## Start here

Continue the customer website and shared commerce backend on `codex/w0-commerce-architecture`. The owner approved the proposed architecture for implementation. Review `W0-CHECKPOINT.md`, `W0-CONTRACTS.md`, and `W0-STATUS.md` first. Antigravity owns the separate OS workspace and consumes approved commerce contracts.

## Current checkpoint

- Added a proposed PostgreSQL catalog migration with approval fields, inventory balances and ledger tables, and a restricted catalog projection.
- Added the server catalog reader and a product detail page with color and size selection. The reader returns an empty catalog when unconfigured and reports upstream failures.
- No migration has been applied and no owner products have been entered. The database and service credentials have not been verified.
- Work remains incomplete. The existing home campaign components, search, try-on, cart shortcuts, checkout and legacy inventory routes still contain mock data or behavior. Do not deploy this checkpoint publicly.

## Resume next

1. Reconcile the migration with the actual staging database and test it in an isolated PostgreSQL instance. Verify approval revocation and prevent edits to approved fields from retaining approval.
2. Remove public paths to mock products and stock. Finish catalog API error states, verify the product cards carry variant IDs and prices, and use owner-approved media only.
3. Replace simulated checkout and tracking with authenticated server operations. Implement transactional reservations, idempotency, verified payment webhooks and order ownership before enabling sales.
4. Run type checks, lint, production build and integration tests. The earlier audit recorded lint failures and build environment limitations. Update this handoff after each slice.

## Shopping Site sources

Read both saved sources through the signed-in browser. “Kapda mafia website vision” describes a premium Indian menswear storefront with editorial campaign imagery, a compact navigation, early product discovery, front and back views, deliberate light and dark themes, and fast mobile guest checkout. Use authentic approved photography and data. Reserve true 3D and virtual try-on for selected products and configured providers.

“Unified Kapda Mafia commerce” connects three experiences. Customers browse and buy, staff scan and bill quickly, and owners manage orders and inventory across channels. All use the same commerce data. Keep cinematic motion on brand surfaces, with fast operational screens. Verify the experience on mobile, tablet and desktop.

Prioritize the customer journey and shared commerce core. Antigravity handles the private OS. Avoid artificial scarcity, fake reviews, fabricated tracking and automatic AI stock changes. Tax rules must be configurable and verified for the business.

The requested website master brief was also absent from the local checkout and the repository default branch. Preserve unrelated working-tree changes when continuing. Never commit environment secrets or unapproved product data.
