# Local commerce staging

This optional development stack connects the existing website and canonical SQL migrations to a persistent, real PostgreSQL database through PostgREST. It binds every service to loopback. It is intended for local development, never public hosting.

## Start
Install the repository dependencies with `npm ci`. Install PostgreSQL 17 and PostgREST 14 from trusted distributions. Verify release checksums where available. Set `KM_PG_BIN` to the PostgreSQL bin directory and `KM_POSTGREST_BIN` to the PostgREST executable. On Windows, the PostgreSQL bin directory is also added to the PostgREST process PATH for its DLLs.

```powershell
$env:KM_PG_BIN = 'C:\Program Files\PostgreSQL\17\bin'
$env:KM_POSTGREST_BIN = 'C:\tools\postgrest\postgrest.exe'
node scripts/local-commerce-stack.cjs
```

On this Windows workspace, the verified local binaries are already under `.local-commerce/tools/`. The PostgREST v14.0 Windows release archive matched SHA-256 `3ad205eb1ab18de85b4acd60e0bf4420792579220a75f47d6ce9e0d95936bf56`. You can run `npm run dev:commerce` directly without setting paths.

Open http://127.0.0.1:3457. Ctrl+C stops the services. The first run creates `.local-commerce/` with a database, migration history and randomly generated local credentials. Subsequent runs reuse it. Keep this directory private and back it up together with its credentials. On Windows, restrict its ACL to your user. Never commit or share it. The runner does not seed or approve products.

Ports can be overridden with `KM_LOCAL_PG_PORT`, `KM_LOCAL_REST_PORT`, `KM_LOCAL_PROXY_PORT` and `KM_LOCAL_APP_PORT`. Choose distinct unused ports. The private bridge accepts only authenticated commerce RPC requests. The website receives its local key server-side. Customer authentication, checkout and payment providers are disabled in this stack. It does not provide Supabase Auth or production hosting.

## Verify
Run `node scripts/local-commerce-stack.cjs --verify` with the same environment. It starts the stack, checks the real database-backed navigation, storefront, tracking and bridge authorization, then stops the services. It does not create orders or publish products.

Add `--browser` to verify mobile and desktop store selection and responsive layout. This requires Chrome or Playwright Chromium. Set `CHROME_PATH` to a Chrome executable if needed. Screenshots stay in the private `.local-commerce/qa/` directory.

The local staging database is separate from Vercel and any hosted Supabase project. For hosted staging, identify an authorized active project, apply reviewed migrations there and configure its secrets through the hosting provider. Production requires separate approval and security checks.
## Import owner-provided drafts

Keep the owner's JSON file outside Git, for example in the private `.local-commerce/` directory. Each product requires `slug`, `title`, `description`, `world`, `category`, `fit`, `variants` and `media`. Variants require `sku`, `size`, `color`, `colorHex` and integer `pricePaise`; `barcode` is optional. Media requires an HTTPS `url`, `alt`, `view` and `provenance` of OWNED or LICENSED. Optional product fields include `tagline`, `gsm`, `fabricDetails` and `careInstructions`.

```powershell
node scripts/local-catalog-import.cjs .local-commerce/catalog.json --check
node scripts/local-catalog-import.cjs .local-commerce/catalog.json --apply-local-drafts
```

The default is validation only. Applying requires the running local stack and targets only its loopback database. The entire import is transactional. It creates unpublished drafts with no approved prices, media or inventory. Existing slugs or SKUs cause the import to fail. Publication and stock entry require a separate authorized owner workflow.
