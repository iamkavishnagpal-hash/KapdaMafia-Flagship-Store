# GENRAGE UX audit

Live browser review, 27 December 2026. Public storefront only. Desktop 1440 × 900, narrow 430 × 932 and 690 × 720 viewport emulation. Narrow and fold-width views do not reproduce physical iOS or Samsung hardware. No purchase, login or payment was completed.

## Header and navigation
- Black narrow announcement strip with small uppercase white text and repeated moving messages: WORLDWIDE SHIPPING, LIMITED QUANTITIES, NO RESTOCK! and LOVED BY 400,000+ HAPPY CUSTOMERS! The second ticker below the hero includes limited-time offer and up-to-60% messages. Both visibly move between captures. Exact speed was not measured.
- Desktop logo left, compact uppercase links across the middle, country, account, search, wishlist and bag icons right. Header overlays the hero and becomes black over collection pages.
- Tops hover opened a wide black panel beneath the header. Text links for tank tops, T-shirts, hoodies, jackets and full sleeves run across the left, with two large editorial images on the right. A white underline marks the active item.
- Bottoms opened a black panel with text links including pants, jeans, shorts and colour-specific baggy/balloon pants. No image was visible in the captured state.
- Bundle opened a shorter panel with bundle prices on the left and two graphic offer images on the right.
- New Arrivals, Basics and Accessories are links in the observed navigation. Tops and Bottoms and Bundle are expandable summaries. Individual hover screenshots for the direct links were not captured.
- At 430px the header becomes a left hamburger and wishlist, centred logo, right search and bag. The light drawer slides over the page, with close, separated category rows, login and currency controls. Tapping Tops opened a nested panel with back navigation, subcategories and two editorial images. Sticky behavior during a long scroll was not independently measured.

## Homepage
- Full-width fashion photography with models and oversized silhouettes. Desktop hero has centred white CTA near its lower edge and small slide indicators at bottom right. The hero changes between captures. At narrow widths it crops the imagery vertically and retains the CTA; the exact source image ratio was not measured.
- Black ticker separates the hero and photographic category tiles. Desktop shows approximately five tiles across in the captured view, with lowercase labels such as new-in, pants, hoodies, tank tops and jackets. Narrow view shows two across.
- The accessibility tree exposes BASICS, LIMITED TIME OFFER, LOWEST PRICES EVER and GENRAGE PANTS sections, product carousels and VIEW ALL links. Product cards include image, wishlist, sale badge, size options, name and sale/regular prices. Press & Media contains brand story columns. Reviews has rating, review cards and previous/next controls. Footer lists tracking, exchange, referral, reviews, policies, about, terms, partnership, blogs and social links. Full visual inspection of every carousel and footer state remains incomplete.

## Collection and cards
- Opened T-shirts via mobile navigation. Desktop screenshot showed four columns, category shortcuts, product count, grid/list controls and Filter. Narrow screenshot showed two columns and compact filter/grid controls.
- Cards use large isolated garment images, small uppercase centred names, red sale badges/prices, struck regular prices and heart icons. The DOM exposes quick-size buttons and disabled sizes; a desktop hover was attempted but a second-image swap was not confirmed in the captured screenshot. Quick-add size behavior was not verified directly.
- Filter click did not produce a verified open panel. Sort, pagination and alternate grid modes remain unverified.

## Product detail
- Opened RAKT BLACK TSHIRT. Narrow view shows a large product image, zoom button, wishlist and thumbnail strip with garment and model images. Name, rating, sale and struck regular price follow. A fixed bottom purchase bar appeared before size selection.
- Pressing the sticky add action moved to the size area and displayed Select a size first. Sizes S–XXL, Size chart, Find My Size, quantity controls, Add to Cart and Buy It Now appear. Product text includes fit, fabric and manufacturing claims. A Complete the Fit bundle and related products appear in page text. Size chart and zoom modal contents were not verified.
- Selected M and pressed the main Add to Cart button.

## Cart and checkout
- Cart overlay showed product thumbnail, selected size, quantity minus/plus, remove icon, original and sale prices, savings, subtotal and checkout. A progress bar showed the amount remaining toward a flat discount and freebie milestones. A Don't Miss Out recommendation appeared below with size and Add.
- Checkout opened a GoKwik overlay after a loading skeleton. At narrow width it filled the screen, with a seasonal banner, expandable order summary, coupon entry and available coupons, mobile-number login field, communication opt-in and Continue. At 690px it appeared as a centred modal over the dimmed cart. Continue was disabled with the phone field empty.
- No phone number was submitted. OTP, address, shipping, COD and prepaid selection were not verified. No payment was attempted.

## Design implications for KAPDA MAFIA
- Give mobile its own header, nested drawer and two-column product grid. Keep search, wishlist and bag immediately reachable.
- Use editorial imagery and compact category discovery above product grids. Reserve desktop width for contextual menu imagery.
- Keep price, size, availability and purchase actions legible. A sticky mobile purchase bar can lead to size selection.
- Use real inventory and verified claims. Avoid copying competitor artwork, urgency or countdowns. Keep checkout focused and preserve the shared bag.
- Validate on real phones and foldable hardware before release. This review does not establish the competitor's backend behavior or accessibility compliance.
