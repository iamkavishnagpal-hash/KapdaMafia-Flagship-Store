# Local setup
Use Node.js 20 or newer and run npm ci in the repository, then npm run dev -- --webpack. Open http://localhost:3000.

For local design QA only, set ENABLE_LOCAL_DESIGN_PREVIEW=true and open /design-preview on localhost. This route is unavailable in production. It contains a labeled, interactive six-step walkthrough and cannot place orders.

Run node --test tests/commerce.test.cjs and node scripts/qa-journey.cjs. The browser script uses installed Chrome on Windows or CHROME_PATH. It writes screenshots to artifacts/journey-qa.

Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server for catalog access. Never expose the service key to the browser. Checkout additionally requires COMMERCE_WEBSITE_LOCATION_ID, COMMERCE_SHIPPING_PAISE, COMMERCE_RESERVATION_MINUTES, COMMERCE_PUBLIC_ORIGIN, COMMERCE_TAX_INCLUSIVE_APPROVED=true and COMMERCE_CHECKOUT_ENABLED=true. Leave checkout disabled until release gates are met.
