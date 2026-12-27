# QA report

## Shopping journey verification

- PASS — automated axe checks using WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags on six routes at 390px and 1440px in both themes. Also checked the mobile filter dialog, enabled checkout, order review and tracking result. This is automated coverage, not a WCAG conformance certification.

- PASS — checkout review, edit and resubmission, including COD, simulated payment and interrupted checkout recovery. Mobile review screenshot: `artifacts/visual-qa/bella-master/order-review-mobile.jpg`.

- PASS — save, reload, failed availability check and successful restore of a saved cart variant in Chromium.

- PASS — product-card wishlist persistence, size-explicit quick add and bag navigation in the isolated Chromium fixture.

- PASS — collection filter dialog, Escape dismissal, focus restoration and applied filters in Chromium. Mobile screenshot in `artifacts/visual-qa/journey-full/collection-refine-mobile.png`.

- PASS — Buy Now isolation and interrupted recovery in the Chromium fixture. The existing bag remained intact and the submitted variant and quantity matched the selection.
- Product screenshots in `artifacts/visual-qa/journey-full/` use labelled QA illustrations. They do not establish production photography quality.

- PASS — isolated Chromium commerce fixture, including store switching, product discovery, wishlist, bag, checkout retry, tracking privacy reset and 48 route/viewport checks.
- PASS — `scripts/qa-shopping-journey.cjs` across 320, 390, 768, 1440 and 1920px; checkout retry uses intercepted requests.
- PASS — 30 Node tests, scoped TypeScript and scoped ESLint. ESLint reported a React version detection warning in the shared dependency environment.
- Browser screenshots in `artifacts/visual-qa/bella-master/` and `artifacts/visual-qa/journey-full/` use isolated fixtures. No live orders or payments were made.
- Full production build, physical-device Safari/Chrome, sandbox payments and staging load capacity remain unverified in this environment.
- Node commerce tests: 14 passed, covering projection validation, identifiers, origin checks, size suggestions, search and recent history.
- Playwright local Chromium: home, collection, cart, checkout and tracking rendered; theme persisted; 54 walkthrough viewport combinations at 320–1920 px had no horizontal overflow; no page errors. Local-only product illustration verified collection navigation, back view, zoom keyboard focus, measurement-based size guide, size selection, bag, checkout and tracking walkthrough.
- Screenshots are generated in artifacts/journey-qa. Product image is a QA illustration, never a published catalog item.
- Scoped ESLint: 0 errors, 2 image optimization warnings.
- Full webpack production build failed because OS layout requests Google Fonts and DNS was unavailable.
- Scoped journey TypeScript check passed. Full TypeScript check previously failed on generated OS order route params. Isolated PostgreSQL 17.9 ran all six migrations and checkout SQL assertions. Concurrent stock and idempotency tests passed. The isolated browser fixture verified the real catalog-to-checkout flow and recent history. Real checkout, providers, devices and staging remain unverified.

- Razorpay test adapter and signature verification passed isolated unit tests with a stubbed HTTP response. Provider sandbox and webhook lifecycle remain unverified.

- Actual-route fixture: 48 viewport checks across eight widths passed. Tracking presentation and private-reference clearing were verified with an intercepted test response. Request-body byte limits passed unit tests.
- The isolated browser fixture also verified bag restoration after reload and navigation to a published category.

- Enabled checkout UI was exercised with intercepted test responses for price changes, interrupted requests, identical idempotent retries and confirmation. No real order or payment was submitted. Desktop and mobile fixture screenshots are generated in artifacts/journey-qa.
- Owner-curated campaign publication, approval invalidation and rendered campaign navigation passed isolated SQL and browser checks.

## Automated accessibility audit

Run `KM_AXE_AUDIT=1` with `node scripts/qa-commerce-fixture.cjs` using the installed axe-core package. The audit covers the six actual routes in light and dark themes at 390 and 1440 pixels, plus enabled checkout and tracking-result states. Automated checks passed after enlarging the tracking return link. Manual keyboard, screen-reader and real-device testing remain necessary.
- Reservation expiry RPC and bounded worker tested locally. Scheduling remains an operational release gate.


## Customer requests and collection refinements

Scoped TypeScript and ESLint checks passed. Fifteen commerce unit tests passed.
The isolated browser fixture passed filtering, request retry with the same
idempotency key, checkout retry, tracking and 48 viewport checks. All seven
migrations and checkout/customer-request SQL assertions passed in isolated
PGlite. Concurrent PostgreSQL tests require the disposable server runner.
No staging or production database was changed.

## Checkout recovery

Eight migrations and SQL assertions passed in isolated PGlite. Scoped
TypeScript and ESLint passed. Browser tests covered refresh after a failed
response, reuse of the same request, and recovery of an existing order.
Recovery uses tab-scoped storage without address data. No live orders were placed.


## Razorpay test lifecycle

Nine migrations and isolated SQL assertions covered reservation, duplicate
capture, inventory ledger, amount mismatch and late-payment review. Browser
fixtures exercised the test-payment UI with an intercepted SDK and callback.
Provider sandbox connectivity, webhook delivery and real staging transactions
remain unverified. No provider calls were made.


## Customer accounts

Ten migrations and isolated SQL assertions passed, including account isolation,
private order claiming and keyset pagination. Browser fixtures covered sign-in,
profile editing, wishlist synchronization and sign-out at 320px. Live Auth
and email delivery remain unverified.


## Product discovery and publication gates

Seventeen commerce unit tests passed. Scoped TypeScript and ESLint passed.
The isolated browser fixture covered front/back controls, account and checkout
flows and responsive routes. Owner-approved legal text is required before
checkout can be enabled.


## Cinematic entrance and Bella checkpoint

- Local Chromium passed 12 viewport widths from 320 to 2560 pixels, store selection, direct links, reduced motion, asset fallback, games and bag review. Screenshots are in artifacts/visual-qa/bella-master.
- The isolated Bella API fixture passed search, stock, budget, origin and invalid inference output checks. Its provider and catalogue are test doubles.
- Scoped TypeScript and ESLint passed. 27 Node tests passed after correcting a stale refund test import.
- The full webpack production build failed in this environment because Google Fonts DNS was unavailable for the independently owned OS layout. Production build verification remains open.
- Real AI inference, migration 023 on staging, real device and Safari testing, full accessibility and load testing remain open. No live payment, database migration or production release was initiated.

## Focused shopping accessibility check
Axe WCAG A/AA checks passed on Chromium at 390px for both stores, collection, product, bag, checkout, tracking and comparison, including populated search, comparison and price-change states. Checkout form was checked with an intercepted configuration. This automated check does not establish WCAG conformance or verify real services.

## Native scrolling
Removed global smooth scrolling and body overflow locking. Chromium wheel checks on the storefront moved the viewport at 390px and 1440px; local p95 animation-frame intervals were 17ms in both runs. Physical-device performance remains unverified.
