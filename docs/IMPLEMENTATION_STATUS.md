# Implementation status

## Mobile and security checkpoint

- Removed the oversized image-less hero and moved product discovery ahead of brand copy. Touch product view controls sit below images.
- Bella reacts briefly to either store choice; approved production artwork can be configured separately from preview concepts. Reduced motion and data saving bypass the reaction.
- Scoped TypeScript and isolated Chromium mobile journey, selection and origin-denial checks passed. Database binding, real-device QA, full security review and representative staging load tests remain open. See SECURITY_READINESS.md.

## Owner catalog checkpoint

- Added guarded local draft import and a shared staff catalog review contract. Publication requires a verified actor, two location permissions, a reviewed snapshot and explicit confirmation. PostgreSQL tests cover rejection, stale drafts, ledger and idempotency.
- The owner UI and authenticated hosted staging verification remain pending. See commerce/STAFF_CATALOG_REVIEW.md.

## Local database checkpoint

- Added a persistent loopback PostgreSQL/PostgREST staging runner using the canonical migrations. No products are seeded or approved.
- Real database-backed storefront, navigation, tracking privacy and bridge authorization passed. Browser checks passed at 360, 390, 768 and 1440px. The full production build passed.
- See LOCAL_COMMERCE.md for startup. Hosted staging, customer authentication, payment and production release remain unconfigured.

## Security and capacity checkpoint

- Added shared database request budgets and fail-closed production configuration for sensitive commerce operations. Migration 024 passed local PostgreSQL WASM assertions, including grants.
- Public storefront and default collection snapshots have a 15-second hard age limit and signed invalidation endpoint. Publisher integration and staging verification remain pending.
- Chromium scroll benchmark measured p95 17ms at 390px and 1440px on the local fixture. The full production build passed. An isolated production-server test verified cache invalidation and measured 137ms p95 for 120 browse requests. Real staging load remains unverified. See SECURITY_READINESS.md for scope and launch gates.

## Current checkpoint

- Checkout now uses a compact header and policy/support footer without storefront navigation or Bella. Product cards show an image-unavailable state for failed media, including failures before hydration.
- Scoped lint, TypeScript and 31 unit tests passed. The isolated commerce regression passed before the media fallback change. A targeted Chromium check passed for checkout navigation and failed product images. Fixture screenshots are in `artifacts/visual-qa/post-deployment-audit/after/checkout-shell-*.webp`.

- Dedicated root gateway and persistent valid store preference implemented. Direct routes remain independent.
- Gateway art is a labelled showroom concept and needs owner approval before release.
- Store navigation loads published categories on demand. Brand facts and metadata use the approved catalog. Organization and existing Product JSON-LD are available.
- Fit guidance uses available measurements and explicit fit preference. Missing measurements remain unavailable.
- See docs/VISUAL_AUDIT.md for deployment evidence and limitations.

## Verification

Scoped ESLint, TypeScript and 31 unit tests passed. The isolated Chromium commerce regression passed, including checkout retry, tracking response, privacy clearing and 48 viewport checks. Gateway checks passed on the initial correction; final gateway screenshots cover five viewport sizes. Vercel preview for commit 158660c is READY. A local production build compiled but its type-check failed because dependencies are not installed in this worktree; the scoped TypeScript check used the shared dependencies.

## Remaining launch gates

Approve showroom and campaign assets, populate actual inventory and business policies, verify payment and shipping in authorized staging, complete physical-device and accessibility review, and measure representative staging load. No production deployment or live transactions authorized.

## Previous checkpoint


## Shopping journey checkpoint

Checkout includes an explicit review of delivery and payment details before submission. Customers can return to edit the form; the mobile review also lists selected items, shipping and the estimated total.

Cart Save for Later retains variant and quantity in browser storage. Moving an item back checks the published catalogue for current price and availability, and preserves the saved item if the check fails. Saved-for-later items remain local to the browser.

Product cards now support shared wishlist actions and quick add when exactly one in-stock variant is available. The quick action identifies its colour and size and respects the available quantity.

Collection filtering now opens an accessible side panel on desktop and a bottom sheet on mobile. Category navigation scrolls horizontally on small screens, and each store has its own collection heading.

Product detail now has a mobile purchase dock, image failure states, catalogue-backed discovery across both stores and Buy Now. Buy Now checks out one selected variant without changing the existing bag; interrupted requests use the shared checkout recovery boundary.

Cart, checkout and tracking now share responsive journey patterns. Cart removal requires confirmation, checkout retries retain the submitted address, and tracking clears private lookup state on reset. Cart hydration uses a stable server snapshot.

**Tested** — isolated Chromium commerce journey, 48 viewport checks, 30 Node tests, scoped TypeScript and ESLint. Screenshots use isolated fixtures. The supplied shutter matches the gateway asset byte for byte.

**Configuration required** — approved live catalogue and business policies, staging migrations, payment sandbox credentials and inference benchmarking. Bella and showroom artwork remain preview concepts pending owner-approved assets. Physical-device and production load testing remain open.

Branch checkpoint for the customer storefront. Mafia OS remains independently owned.

| Area | Status |
| --- | --- |
| Gateway | Working locally. Full-viewport shutter, sliding glass layers, store selection and session bypass. |
| Storefronts | Distinct concept showroom artwork in development and Vercel previews. Production uses approved campaign media or typographic fallback. |
| Bella | Preview-only character concept and selection reactions. Bella’s World, optional games and bag review implemented. Actual Bella photos and approved animation frames required. |
| Search and outfits | Catalogue-backed bounded suggestions. Outfit selection uses available tees, cargos and sneakers. Sizes selected on product pages. |
| Inference | Configuration required. Optional OpenAI-compatible self-hosted endpoint with validated filter output and database request budgets. Model benchmarking and deployment remain open. |
| Commerce | Existing shared checkout, inventory and order boundaries preserved. Provider, business data and staging acceptance remain launch gates. |

Next checkpoint — apply migration 023 to an authorized staging database, configure and benchmark an approved inference service, verify real product data and device accessibility, then review the preview. No production database changes or releases were made.

Rollback — revert the feature commit on its branch. The additive budget table and RPC can remain unused. Remove them only through a reviewed migration after confirming no callers.

### Latest storefront checkpoint
Accessible catalog suggestions use published products; isolated mobile Chromium keyboard and thumbnail checks passed. Featured brand facts are labelled as a subset of the catalog. Organization and published Product JSON-LD are already present. TypeScript and scoped ESLint passed. Production release and real commerce verification remain gated.

Comparison now supports up to three published pieces across stores, with current prices, sizes and materials. Isolated mobile Chromium selection, removal and clearing passed; screenshot uses fixtures. TypeScript and scoped lint passed.

Return/exchange retries now preserve the exact submitted payload and lock editing after an uncertain response. Full isolated Chromium journey and 48 viewport checks passed, including interrupted request retry. Real provider and staging checks remain pending.

Bag review now checks published variant prices and available quantities before checkout. Price changes require explicit acceptance; unavailable quantities block the bag checkout link. Isolated mobile browser tests covered changed prices and stock, with TypeScript and scoped lint passing.

Desktop product pages now display available photographs in a two-column gallery with captions and keyboard-accessible enlargement. Mobile retains swipe and thumbnail controls. Isolated desktop/mobile browser checks, TypeScript and scoped lint passed.

### Mobile scrolling and visual refinement

Responsive catalog, editorial and gallery images now request sized derivatives for allowlisted media. Full-resolution zoom images mount only when opened. The footer groups shopping, customer care and account links. Unknown media hosts retain their original URLs pending allowlist review.

Production build, TypeScript, scoped lint and the isolated commerce journey (48 viewport checks) passed. Chromium touch scrolling at 360/390px and wheel scrolling at 768px passed with 4× CPU throttling, no horizontal overflow, and 17ms p95 frame intervals on the local empty-catalog storefront. These measurements do not cover physical devices or a populated production catalog. Screenshots are in artifacts/visual-qa/mobile-scroll-local/.

After building, run node scripts/qa-mobile-scroll.cjs. Set KM_NEXT_DIST_DIR for a non-default build directory and QA_OUTPUT to capture screenshots. The script starts a loopback server and checks the image optimizer.

### Credential and purchase-control hardening

Commerce database, auth and payment requests reject redirects. Database configuration accepts HTTPS origins, or loopback HTTP in development only. A local redirect-sink test verified no credentials reached the second server for 301/302/307/308. Product purchase controls remain disabled until hydration completes, preventing lost early size selections.

The isolated Chromium commerce journey passed, including 48 viewport checks. A separate delayed-script test verified the size control is disabled before hydration and works afterwards. Payment boundary tests, TypeScript and scoped lint passed. Hosted security testing, provider verification and production capacity remain release gates.

### Worker and release readiness

Expiry and order-notice workers reject credential redirects and invalid database origins. The release runbook now covers migrations through 025, staging gates, worker setup and rollback. The environment example includes checkout and worker controls with approvals disabled. Local commerce unit and redirect-sink tests passed; no hosted configuration or production data was changed.

### Private order reference handoff

Order confirmation and the tracking reference panel offer explicit copy and local text download actions. Clipboard failures expose selectable text. No reference is placed in a URL or sent to a third party. Customers are advised to keep the details private.

The isolated Chromium checkout journey verified the downloaded token and clipboard fallback; 48 viewport checks passed. TypeScript and scoped lint passed.

### Account-authorized tracking

Linked orders can open shipment and status details directly from the signed-in account. Migration 026 exposes a service-only read RPC scoped to the verified customer; guest tracking still requires its private reference. The isolated PostgreSQL suite covers cross-account access and the browser fixture covers the account view and API authorization boundary. Hosted migration and auth-provider verification remain pending.

### Responsive clothing rail — preview
Reviewed Genrage, Snitch and Urban Monkey at desktop and mobile viewport widths. The live Kapda homepage used a large crest and oversized mobile copy. The preview adds an original, labelled showroom concept, a single short camera settle, compact mobile copy and direct collection access. Approved campaign/product imagery takes precedence. Reduced motion disables the animation. The concept is disabled in production until owner approval. Run scripts/qa-rail-storefront.cjs after building with KM_RAIL_CONCEPT_PREVIEW=1 locally.

### Shopping journey continuity
Collection and product pages share store-aware breadcrumbs, including a direct category return from the product page. Bag, checkout and tracking use a compact consistent stage indicator; only checkout links back to the bag. Mobile collection headings and spacing are reduced. Production build, scoped lint and isolated Chromium commerce regression passed, including breadcrumb assertions and 48 viewport checks. Checkout and product screenshots were reviewed using synthetic fixtures. Real payment and staging acceptance remain pending.

Order confirmation now separates the private receipt from next actions, keeps the tracking secret collapsed by default, and moves focus to the heading on completion. Copy/download and recovery actions remain available. Isolated browser verification covers the receipt and privacy controls.

Verified-purchase reviews now support authenticated delivered-order submission and location-scoped staff moderation with audit records. Isolated PostgreSQL and Chromium review checks passed. Staging migration and trusted staff gateway integration remain pending.

A trusted-server manual review gateway now verifies staff identity and uses location-scoped moderation RPCs. Four isolated gateway tests and scoped lint passed. Staging credentials and staff permission provisioning remain required.

Fulfillment now has a disabled-by-default authenticated staff CLI and service-only approval issuer. Independent approvers bind exact action, version and payload for five minutes; issuance is audited and retry-safe. Isolated PostgreSQL tests cover self-approval, tampering and idempotent execution. Staging permission provisioning remains pending.

Refund approval now uses independently verified staff identities and a test-payment-only prepare wrapper. SQL tests rejected self-approval, modified amounts and live payment preparation; CLI tests and scoped lint passed. No provider request was made.

Carrier binding now supports independent, audited approval with a five-minute expiry and exact shipment reference validation. The staff CLI requires a separate carrier opt-in. Isolated PostgreSQL and CLI tests passed. Staging permissions and carrier integration remain unconfigured.
