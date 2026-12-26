# Local design study

The design study uses conceptual artwork and illustrative prices to review the shopping layout. It never reads or writes the canonical catalog, bag, orders or payment services.

Start the development server with `ENABLE_LOCAL_DESIGN_PREVIEW=true` in the environment, bound to `127.0.0.1`. Open `/design-preview`. The route requires development mode, explicit opt-in and a loopback host. Production builds return 404.

The toolbar switches between the clothing and footwear studies. Use the journey steps to review the home, collection, product, lookbook, bag, checkout and tracking layouts. All amounts and measurements in this study are illustrative.

Run `node scripts/qa-design-preview.cjs` against the local server with `KM_PREVIEW_URL` set to its loopback URL. Set `KM_PREVIEW_ARTIFACTS` to a directory to capture desktop and mobile screenshots.

The reviewed captures are in `artifacts/visual-qa/design-study`. Replace conceptual artwork in the real storefront only after owner approval through the canonical publishing workflow.
