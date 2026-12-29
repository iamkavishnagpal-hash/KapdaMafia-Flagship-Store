# Developer handoff for Kapda Mafia × Shoes Mafia

Use this document as a scoped implementation prompt. Continue the existing Next.js application. Read AGENTS.md and inspect the current branch before editing. Preserve product records, store preference, shared bag, working fit hover and existing commerce boundaries. Do not rewrite the application, rename routes or replace its folder structure.

## Evidence and scope

The baseline is Vercel preview commit 60a92e3. Browser captures cover 390 × 900 mobile and 1440 × 900 desktop. Twelve routes were opened at each size. All 24 responses were 200 and no horizontal overflow was found. The image scan found no completed, visibly broken images at capture time. A full-page capture does not prove all lazy media loaded or all controls worked.

Evidence is in artifacts/visual-qa/deep-storefront-audit. route-audit.json contains the actual CTA inventory. Each repeated product card shares one implementation. Test that implementation across clothing, footwear, available and unavailable variants rather than claiming hundreds of independent controls passed.

The new demo confirmation tests intercept only checkout and tracking responses. They prove browser state changes, error recovery, receipt, bag clearing and local demo tracking. They do not verify live invoices, payment, stock deduction, shipment or backend authorization. The real checkout currently has no OTP stage.

## Design assessment

The current site has a coherent dark palette and usable product discovery. It still reads as a design study because the two homes reuse the same composition, the same few products repeat, typography has several competing overrides, and cutout imagery dominates the editorial experience. Shoes Mafia previously repeated all three shoes twice with one small category tile stranded in a five-column row. That repetition has been removed in this patch.

“AI smell” here describes observable design choices, not a reliable authorship detector. The principal signals are generic editorial titles, synthetic-looking catalogue consistency, repeated grids with little narrative distinction, material claims reused across product types, and visual promises that outpace configured commerce. No automated tool can certify the absence of an AI aesthetic.

A premium agency result would spend first on authentic photography, garment and footwear details, restrained composition, coherent type and operational trust. A dollar price does not establish design quality. Independent human review and actual customer tasks are the acceptance standard.

## Patch discipline

For each item below, open the named file and search for the quoted symbol. Line numbers are discovery hints from this checkpoint and can drift. Change only that block and directly related CSS or tests. If a source changed in another branch, reconcile the diff before editing. Do not change a working neighboring section to make a screenshot look consistent.

Every patch must state the observed problem, changed files and measured validation. Keep factual business content owner-approved. Do not fabricate reviews, stock, delivery promises, size charts or product models.

## Page and section instructions

| ID | Exact file and anchor | Observation and requested scoped change | Acceptance |
| --- | --- | --- | --- |
| G01 | src/components/StoreEntrance.tsx, enter(world) and .sign | Preserve the supplied shutter and approved two-store selector. Keep only “Select your store” above the two names. Keep single navigation guard and natural direct routes. | Fresh session, returning session, disabled storage, Escape, direct PDP and rapid clicks behave deliberately. No gateway on checkout. |
| G02 | src/components/StoreEntrance.module.css, .shutter and .facade | Keep architecture still while shutter moves. Keep existing shutter timings. Refine only the selected-store handoff if an actual frame discontinuity is reproduced. | Capture closed, opening and selection frames at 390, 768 and 1440. Both storefronts remain side by side and readable. |
| H01 | src/components/study/StudyStore.tsx around 214–240, tickerItems and .header | Separator, theme background, logo and badge hydration were fixed previously. Preserve those fixes. Add state announcements only where missing. | Light theme stays light after scroll on both stores, collection and PDP. Badge never shows a false initial zero. |
| H02 | src/components/study/StudyStore.module.css, .header, .mega, .actions | Mega menus still have hardcoded dark colors. Reconcile their foreground and surfaces with the selected theme without altering menu structure. | Keyboard and pointer reach the same links. Menus never trap focus. Mobile has a clear store switcher. |
| H03 | src/components/study/StudyStore.tsx around 319, panel==='menu' | Fixed in this patch by using menuFeatures(menu). Preserve category-appropriate promo cards. | Bottoms promo cards contain bottoms, and footwear navigation never advertises apparel as its own stock. |
| H04 | Same file around 324, panel==='search' | Debounce and thumbnails are implemented. Add a useful empty-result state and an explicit query reset control. | Rapid typing returns only the final query. Results stay store-specific. Keyboard close restores focus. |
| H05 | Same file around 326, panel==='wish' | Fixed in this patch. Clothing uses /collections/new and footwear uses /collections/shoes. | Save, unsave, reload and empty recovery work in both stores. Shared wishlist state stays consistent. |
| C01 | Same file around 242, .storeScene and CMS campaign fields | Home campaigns look related but use the same split composition. Create one clothing-specific image treatment and one footwear-specific treatment using approved media. Keep the CTA immediately visible. | Clothing communicates fit and fabric. Shoes communicates silhouette, sole and materials. Product discovery remains within the first screen or the next screen on mobile. |
| C02 | Same file around 252, sceneCaption | Replace “Streetwear edit.” and “The on-foot edit.” only with owner-approved campaign language grounded in actual pieces. Avoid generic slogans and unverifiable origin claims. | Copy names the campaign or fit and supports a clear shopping decision. No generated business facts. |
| C03 | Same file around 258, first product rail | Keep products early. Use approved ordering rather than assuming array order means a new release. | The label “New drops” corresponds to an actual release field or merchant curation. |
| C04 | Same file around 261, .tiles | Clothing has five category tiles in a two-column mobile grid, leaving a lone fifth tile. Make the final tile intentionally full-width or use a bounded horizontal strip. Avoid enlarging every tile. | No accidental empty cell. Images retain consistent crop. All categories remain directly accessible. |
| C05 | Same file, Footwear Edit | Duplicate shoe rail and stranded category tile were removed in this patch. Do not reintroduce repetition to fill page length. Add a material or sole editorial only when approved content exists. | One useful rail with all current shoes. Additional sections add new information rather than the same products. |
| C06 | Same file around 186, card(x) and .cardPhoto | Product cards carry a discount badge, heart, fit control, quick add, price and crossed-out MRP. Reduce competing emphasis without deleting functional actions. Consider neutral price text with one restrained sale accent. | Product image, name and price dominate. Fit and quick add are discoverable on touch and keyboard. |
| C07 | StudyStore.module.css, .quick, .sizes, .heart, .fitToggle | Several controls are 32–38 pixels. Increase mobile touch areas to approximately 44 pixels through padding and gaps. Preserve image proportions and tilt/hover. | At 320 and 390 pixels, size targets do not overlap, clip or hide product links. |
| C08 | StudyStore.tsx around 273, matches, toolbar and pagination | Add an active-filter summary and useful recovery when no products match. Keep existing sort, count and pagination logic. | Category, size, stock and price filters combine correctly. Clear all resets page one. Sorting changes actual order. |
| P01 | Same file around 284, gallery and thumbs | Gallery exists but lacks a verified swipe experience and product-specific sole/fabric views. Add gestures only over a genuine image set. | Every supported view maps to the selected product and color. Zoom closes with Escape and restores focus. |
| P02 | Same file around 299, quantity | Quantity buttons now have explicit labels and a disabled lower bound. Keep the variant stock check authoritative. | An unavailable size cannot be added. Quantity cannot silently exceed selected-size stock. |
| P03 | Same file, Fit/Materials/Care/Shipping, Fit/Materials/Care/Shipping details | Unsupported default “oversized” and “heavyweight cotton” claims were removed in this patch. Add real garment measurements or shoe sizing only from approved data. | Footwear never displays apparel fabric/fit assumptions. Missing facts use an honest unavailable state. |
| P04 | Same file around 335, panel==='chart' | “Find my size” currently opens an illustrative size-selection panel, not a recommendation. Replace with actual measurement guidance when provided, otherwise name the action “Size guidance.” | No invented measurements or fit guarantees. Buying remains possible without AI. |
| P05 | Same file around 305, COMPLETE THE FIT | First available catalogue items are shown as outfit recommendations. For shoes this is a row of other shoes. Use merchant-approved outfit associations or rename the shoe rail “More footwear.” | A claimed complete outfit contains compatible real clothing and footwear with valid sizes and deterministic totals. |
| P06 | Same file around 306, stickyBuy | Keep sticky purchase controls. Add safe-area padding and respect reduced motion when scrolling to sizes. | iOS keyboard, browser bars and bag drawer never cover purchase actions. Focus moves to the missing size input. |
| B01 | Same file around 339, panel==='bag' | Verify quantity increase/decrease, remove, persistence, mixed stores and revalidation. Keep existing cart data model. | A clothing item and shoe survive store switching. Removing an item updates count and subtotal immediately. |
| B02 | src/components/study/StudyCheckout.tsx around 79 and 165 | Coupon validation uses the API but displayed discount is recalculated with a separate hardcoded function. Checkout POST does not submit the coupon. Consolidate through the existing authoritative pricing boundary after backend coordination. | The applied coupon, review total, submitted order and receipt always agree. Expired/unsupported coupons never appear applied. |
| B03 | Same file around 89, complete() | The route creates an actual tax invoice. Do not call it a harmless demo. Tests must intercept it or use a documented staging datastore. Add an explicit demo boundary only through an approved architecture patch. | Repeated requests cannot create duplicate invoices. Full published variant/stock validation occurs server-side. |
| B04 | Same file around 142, checkout banner | Fixed in this patch by replacing the premature invoice claim with a neutral checkout label. Preserve this correction. | No success, charge, dispatch or invoice claim precedes a verified server result. |
| B05 | Same file around 238, pincode handler | Fixed stale city/state when the pincode changes. Replace the four-entry lookup only when a real address service or maintained dataset is available. | Unknown pincodes leave editable city/state fields without stale location data. |
| B06 | Same file around 289, review and Place order | Distinguish COD, UPI request and verified payment status. Keep order summary and edit-address recovery. | Timeout and retry retain bag and address state. Payment is never inferred from selection alone. |
| T01 | src/components/study/StudyTracking.tsx around 29–47 | Fixed case-insensitive demo lookup and the local fallback falsely marking prepaid as paid. Add request cancellation if racing queries are reproduced. | Confirmed demo receipt survives reload. Unknown references show a clear error. Local fallback displays UNVERIFIED. |
| T02 | src/app/api/storefront/track/route.ts | Source currently looks up an invoice by reference and returns shipping_address, customer_name and items without an ownership check in this handler. This is a launch blocker requiring backend coordination. Do not probe real customers. | Tracking requires a signed per-order capability or authenticated ownership. Return a minimal public status DTO. Rate-limit attempts. Tests deny a second customer's access. |
| T03 | src/lib/commerce/study-orders.ts, readStudyOrders | Local storage accepts KM-DEMO identifiers only, while real invoices use other identifiers. Keep demo receipts clearly separated from authoritative order history. | Demo tracking never reports real financial verification. Real account orders come from authorized server reads. |
| E01 | src/app/lookbook/page.tsx | Empty lookbook uses legacy /collection while main shop uses /collections routes. Confirm catalogue compatibility before changing. Use the active world's canonical collection destination. | Both content-present and content-missing states lead to useful shopping routes. |
| E02 | src/app/account/page.tsx and src/components/AccountView.tsx | Account page responds, but identity provider and authorized order access require independent testing. | Do not call authentication complete from a 200 response. Include empty, expired-session and denied-order states. |
| E03 | src/components/SocialFeatures.tsx and StudyStore.tsx footer | Store-specific direct Instagram links now exist in the storefront footer. Latest reels are not API-synced. | Each world opens its own profile. Add approved reels only through authorized Meta access with cached server reads and a profile fallback. |
| E04 | StudyStore.tsx around 308 and StudyStore.module.css, .bellaNote | Small Bella concept artwork and greet/dismiss states are included on homepages only. Refine from an approved Bella reference before production character matching. | No launchers over product, bag or checkout. Touch and keyboard work. No sound. Reduced motion removes movement. |
| E05 | StudyStore.module.css, .store, .sectionHead h2, repeated sceneCaption rules | Arial and successive heading overrides weaken the intended typography system. Consolidate just those selectors into intentional display/body roles using existing licensed local fonts. | One type hierarchy across both stores. Mobile headings fit without arbitrary compression. No new font subscription. |

## Motion specification

Keep native scrolling. Preserve current product hover/tilt code. Use cubic-bezier(.22,1,.36,1) for UI reveals and store entry except the already-approved mechanical shutter easing.

- Controls respond in 120–180ms through border, underline or small position feedback.
- Drawer entry takes 240–300ms through translation and opacity. Focus and scroll state restore on close.
- Fit image swaps take 180–240ms without scale jumps or layout change.
- Campaign changes settle within 300ms. Provide pause and explicit controls. Hidden tabs and reduced-motion users do not get automatic progression.
- Bella responds to an intentional hover, focus or tap. In the included experiment the artwork moves only 5px. It is decorative character artwork, not a photograph of the owner's actual cat or a full animation system.
- No permanent will-change, continuous scene movement, forced smooth scrolling or automatic sound.

## AI and 3D direction

AI should solve real shopping questions. Prioritize exact catalogue search, cart explanation and measurement-based size guidance through authorized tools. Add styling only when real outfit associations and availability are returned. A language model must never invent stock or change the bag without confirmation. Keep useful deterministic alternatives when inference is unavailable.

Add one optional footwear 360 viewer only after a genuine image sequence or commercial-use 3D asset exists. Lazy-load it after a user opens “View details.” Keep the standard gallery and purchase controls available. Validate on mobile before extending to more products.

Clothing gains more from authentic front/back and on-body photography, fabric closeups and fit measurements than from a generic spinning mesh. A lightweight hanger interaction may link real published garments, with a static touch-friendly alternative. It must not replace the accessible catalogue.

Do not use AI-generated media as real product photography. Do not claim a 2D image effect is true 3D. Avoid a talking cat head, game-like tunnel, particles, neon and a permanent chatbot covering shopping space.

## Content and ownership requirements

The owner supplies approved campaign images, product angles, measurements, business policies and Bella photographs. Meta authorization is required for automatic Instagram media retrieval. Existing concept imagery can support the approved showcase but must retain provenance.

Keep Mafia OS files and shared database authority out of this UI patch. Backend issues B02, B03 and T02 require coordinated contracts and isolated integration tests. No production financial writes are authorized by this audit.

## Delivery and acceptance

Run the scoped browser scripts on both stores at mobile and desktop sizes. Save before/after screenshots for each changed component and record the source commit. Include light/dark, keyboard, reduced motion, empty bag/wishlist, no-result filters, unavailable sizes, API failure/retry, demo confirmation and tracking.

Use the local isolated demo test for the complete simulated journey. Use authorized staging with disposable catalogue and order data for real integration. Never describe intercepted success as payment or inventory verification.

Deliver the changed files, updated preview, evidence and unresolved blockers. Do not claim “100% perfect,” guaranteed security or a measured capacity without evidence. Keep production release separate from the preview deliverable.
