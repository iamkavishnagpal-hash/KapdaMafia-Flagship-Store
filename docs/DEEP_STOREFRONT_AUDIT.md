# Deep storefront audit results

## Scope and evidence

Baseline preview commit 60a92e3. Browser inventory opened twelve routes at 390 × 900 and 1440 × 900. All responded with HTTP 200 and no horizontal document overflow was measured. Source inspection and rendered screenshots were both used. Raw CTA inventory is in artifacts/visual-qa/deep-storefront-audit/route-audit.json.

Routes included the gateway, both store homes, Tops, Bottoms, Shoes, clothing PDP, footwear PDP, tracking, Bella, lookbook and account. Status 200 proves route delivery only. It does not establish working authentication, AI, content publication or payment.

## Changes implemented in this patch

- Removed duplicate footwear merchandising and the isolated single tile that occupied a five-column desktop category grid.
- Made footer categories match the active store and added the appropriate Instagram profile link.
- Mobile submenu promo cards now follow the chosen category.
- Footwear's empty wishlist now returns to footwear discovery.
- Product quantity controls have meaningful labels and a disabled minimum.
- Missing product material, fit and care data no longer renders unsupported default cotton/oversized claims. Footwear uses a Materials heading.
- Changing a pincode clears old city/state data before resolving known locations.
- Checkout no longer claims that a GST invoice has already been generated before submission.
- Local demo tracking matches reference case consistently and reports payment as unverified.
- Added a small dismissible Bella character moment in the homepage footer. It responds to hover, keyboard and tap, with reduced-motion support and no sound. The image is an existing concept asset, not a verified photograph of Bella.
- Reused all existing cart, checkout and catalogue boundaries.

## Functional evidence

qa-deep-demo.cjs passed four combinations, clothing and shoes at mobile 390 and desktop 1440. It exercised search into PDP, image zoom, size chart, size helper, accordions, missing-size validation, quantity, Add to Cart, contact, pincode replacement, address editing, payment selection, review, failed submission, retry, confirmation, tracking, unknown reference and cleared bag.

Checkout and tracking were intercepted with explicitly synthetic KM-DEMO records. These results prove the browser journey only. No production order, invoice, stock deduction, message or payment was created. The demo receipt is stored in that isolated browser context and removed when the context closes.

The current checkout has no OTP stage. Live payment and real tracking authorization remain unverified.

qa-deep-controls.cjs passed all four store/device combinations. It exercised mobile nested menus, desktop mega menu, campaign switching, wishlist save/view, size and stock filters, Clear all, all three alternative sorts, fit view, quick size add, quantity increase/decrease, remove, light theme after scroll and theme persistence after reload. The screenshot pass used reduced motion. Previous category/shared-bag tests remain recorded separately.

## Unresolved findings

Critical before commercial launch
- /api/storefront/track reads by order reference and returns personal/order fields without an ownership check in this handler. Coordinate signed tracking capabilities or authenticated ownership with the backend owner. Do not query real customer references during QA.
- /api/storefront/checkout issues actual invoices. A showcase must have an explicit isolated demo boundary before open-ended public order testing.
- Coupon display, server validation and final order creation do not currently share one authoritative total path. The checkout submission does not send the selected coupon.

Important design and usability work
- Both stores still use closely related hero compositions and generic campaign copy.
- Clothing repeats similar cutout cards across multiple sections.
- Missing real measurement data makes Find my size an illustrative selector.
- Complete the Fit on footwear recommends other shoes rather than a coordinated outfit.
- Several mobile size and quick-add targets remain below the desired 44px touch area.
- Some styles repeat and override earlier typography definitions.
- The /lookbook and /account fallback links use legacy /collection routes.
- Account, support, policies, actual Instagram reel syncing and AI require configuration/content checks.
- Public customer care exposes an Admin OS link. Consider moving owner access outside primary retail navigation without implying that hiding a link provides security.
- Core Web Vitals, physical-device Safari testing, load capacity and backend concurrency have not been measured in this pass.

## Premium direction

Prioritize authentic content, specific campaign composition, restrained product UI and shopping confidence. Add one genuine, optional footwear 360 experience after real assets exist. AI should retrieve actual products, explain sizes from measurements and inspect the authorized bag. Bella should be a quiet character detail with predictable placement and no purchase obstruction.

The full developer-ready patch instructions and acceptance matrix are in PREMIUM_DEVELOPER_HANDOFF.md. Source line numbers are hints. Stable code anchors are the authority.
