# Visual experience

KAPDA MAFIA × SHOES MAFIA shares one commerce backend. The flagship gateway
leads to /store/clothing or /store/shoes. Both use the published catalog and
share the existing bag, checkout and tracking routes. The Stores link reopens
the gateway. Direct shopping links bypass it.

## Current visual checkpoint

The gateway uses the owner-supplied shutter image at
`public/media/flagship-shutter.jpg`. The foyer currently uses architectural
CSS and typographic signage as a lightweight fallback. The signs and SM mark
are interface typography, not approved brand logo files. No product or showroom
photography has been invented. Replace the fallback with owner-approved layered
showroom artwork and a verified Shoes Mafia identity when available.

The storefront hero uses approved catalog hero media where available. In its
absence it displays a typographic brand panel and a truthful empty state.
Editorial campaigns appear only when linked to a published product.

## Review

Run `node scripts/qa-flagship.cjs` from the application directory to capture
local desktop, tablet and mobile screenshots in `artifacts/visual-qa`. The
script uses an isolated empty catalog. Run `node scripts/qa-commerce-fixture.cjs`
for the isolated shopping and checkout tests. These fixtures never publish
products. Real campaign imagery, social embeds, payment configuration and
independent design review remain launch dependencies.
