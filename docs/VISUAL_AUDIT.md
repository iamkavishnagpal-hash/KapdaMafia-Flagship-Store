# Visual audit

## Deployment evidence

Production was inspected at https://kapdamafia.vercel.app/ (7021b37). The requested preview was 1320b08. The latest READY preview found during the audit was 839ce5e at https://kapda-mafia-6lcedc5op-kavishnagpal2642-4190s-projects.vercel.app/. Vercel's authenticated fetch returned HTTP 200 for the preview, but the browser redirected to Vercel sign-in. Preview visual parity could not be independently verified in that browser session.

Fresh production screenshots are in artifacts/visual-qa/post-deployment-audit/before/. These show the existing split hero and limited navigation. Local corrective screenshots in after/ are development evidence, not deployed production screenshots.

## Corrections

The root now renders a dedicated gateway. A valid persistent store cookie redirects returning visitors to the canonical store. Query strings and referrers do not bypass first-time selection. Skip and reduced motion reveal both choices. Escape never selects a store. Deep links retain their own routes. The gateway includes static links without JavaScript and a fallback for missing shutter art.

The supplied shutter remains the foreground asset. The doorway uses separate clipped shutter and glass layers. The showroom image is labelled as a concept in the interface. It requires owner approval before commercial release. The same image is used across environments. Authentic campaign imagery remains necessary for finished storefront merchandising.

Store menus now expose published categories on demand. Storefronts include a short brand story and catalog-derived prices, sizes and materials when available. Product structured data already exists and the gateway adds Organization markup.

## Verification limits

Local Chromium checks cover gateway viewports, query/referrer arrivals, reduced motion, selection, persistent preference, history, skip, failed shutter and JavaScript-disabled links. Physical iOS Safari and Android devices, authenticated preview screenshots, production asset approval and representative staging load tests remain outstanding. No production release was performed.
