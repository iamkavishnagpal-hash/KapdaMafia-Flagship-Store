# BELLA OS dependencies and operating costs

This register covers the local BELLA checkpoint in the shared KapdaMafia-Flagship-Store application. Package versions are the resolved versions in `package-lock.json`. License identifiers come from package metadata. They describe the dependencies' declared licenses. They do not establish distribution rights for the application, datasets, media, or fonts.

## Direct packages in the shared lockfile

| Component | Resolved version | Declared license | Role |
|---|---|---|---|
| `next` | 16.3.0 | MIT | Shared application and API runtime |
| `react`, `react-dom` | 19.2.8 | MIT | Shared UI runtime |
| `@libsql/client` | 0.18.0 | MIT | BELLA local SQLite connection and transactions |
| `lucide-react` | 1.31.0 | ISC | UI icons |
| `clsx` | 2.1.1 | MIT | CSS class composition |
| `tailwind-merge` | 3.6.0 | MIT | Tailwind class composition |
| `framer-motion` | 13.1.0 | MIT | Shared UI motion |
| `@supabase/supabase-js` | 2.116.0 | MIT | Existing storefront integration |
| `@tensorflow-models/pose-detection` | 2.1.3 | Apache-2.0 | Existing storefront try-on code |
| `@tensorflow/tfjs-backend-webgl`, `@tensorflow/tfjs-converter`, `@tensorflow/tfjs-core` | 4.22.0 | Apache-2.0 | Existing storefront try-on dependencies |
| `@tailwindcss/postcss`, `tailwindcss` | 4.3.3 | MIT | CSS build |
| `typescript` | 5.9.3 | Apache-2.0 | Type checks and local BELLA CLI tooling |
| `@types/node` | 20.19.43 | MIT | Development types |
| `@types/react` | 19.2.18 | MIT | Development types |
| `@types/react-dom` | 19.2.4 | MIT | Development types |
| `eslint` | 9.39.5 | MIT | Lint tooling |
| `eslint-config-next` | 16.3.0 | MIT | Next.js lint rules |

The Windows validation checkout also had Playwright 1.65.1 (Apache-2.0) and Drizzle ORM 0.45.4 (Apache-2.0) in its working-copy lockfile. Neither was in the committed baseline manifest. Playwright is browser QA tooling. The local BELLA database path uses `@libsql/client`. Its lockfile includes the native `libsql` and `@libsql/win32-x64-msvc` 0.5.29 packages, both marked MIT.

Validation environment observed on Windows was Node.js 26.13.1, npm 11.20.0 and installed Chrome 159.0.8154.113 for browser QA. These are observed versions. This register does not establish a supported-platform matrix, redistributable installer, binary checksum or license inventory for those tools.

## Services and costs

| Boundary | Local checkpoint | Cost or release dependency |
|---|---|---|
| OS, database and backups | Runs on the host using a `file:` SQLite database and local plaintext snapshots. The private browser UI uses same-origin `/api/business/v1` requests. | No database or application SaaS subscription is required for this slice. Budget for host and disks, electricity, monitoring, retention, and restore drills. Encrypted off-site retention remains release work. |
| Package installation and telemetry | `npm ci` uses the committed lockfile and needs registry access on a cold cache. The installed Next.js version supports `NEXT_TELEMETRY_DISABLED=1` for local build and runtime commands. | Offline installation media and an air-gapped deployment check remain unverified. |
| BELLA Chief of Staff | The current engine uses local rules plus permission-scoped application data and owner approvals. | No cloud inference API or downloadable model is needed here. A future local LLM or voice model needs an approved version, license, storage and hardware benchmark. |
| Counter payments and hardware | The POS records cash and manual UPI or card tender evidence. | Payment processing, settlement and merchant fees belong to the chosen provider. Scanner, printer and payment-terminal compatibility and procurement remain unverified. |
| Public storefront and fulfillment | Storefront hosting, catalog services, customer payments and shipment integrations have separate configuration. Canonical stock integration with BELLA is pending. | Hosting, domain, connectivity, provider fees, shipping, and returns depend on the selected plan and actual use. No purchase, activation, or live cutover is included in this checkpoint. |
| Messaging and other connectors | Billing and stock workflows in this checkpoint don't require WhatsApp, SMS, marketplace, or external AI credentials. | Confirm current vendor terms, approved scope and real quotes before budgeting or activation. No provider prices were verified for this checkpoint. |

## License review still open

The full transitive dependency and native-binary audit is incomplete. Check actual license texts, required notices, and redistribution terms before shipping an installer. Independently clear storefront artwork, uploaded assets, fonts, model weights and external reference material. Their status is unknown in this register. Preserve the lockfile integrity records and record checksums, acquisition URLs, and notices for any future bundled executable or model.
