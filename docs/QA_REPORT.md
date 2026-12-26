# QA report
- Node commerce tests: 5 passed, covering projection validation, identifiers and origin checks.
- Playwright local Chromium: home, collection, cart, checkout and tracking rendered; theme persisted; 54 walkthrough viewport combinations at 320–1920 px had no horizontal overflow; no page errors. Local-only product illustration verified collection navigation, back view, zoom keyboard focus, measurement-based size guide, size selection, bag, checkout and tracking walkthrough.
- Screenshots are generated in artifacts/journey-qa. Product image is a QA illustration, never a published catalog item.
- Scoped ESLint: 0 errors, 2 image optimization warnings.
- Full webpack production build failed because OS layout requests Google Fonts and DNS was unavailable.
- Scoped journey TypeScript check passed. Full TypeScript check previously failed on generated OS order route params. Database integration tests are written and unrun. Real checkout, providers, devices and staging remain unverified.
