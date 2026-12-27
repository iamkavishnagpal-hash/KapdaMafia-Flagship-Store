# Keep the transaction pilot on a private local listener

Accepted for the first BELLA OS checkpoint. Base commit `f600b69`.

- The existing Next.js project ships the private OS routes and business API with the storefront code. The proxy denies both private namespaces outside local development or an explicitly enabled loopback private runtime. A public runtime uses the default. A self-hosted private process must bind to loopback. This is a route and process boundary with a shared application build.
- SQLite remains the local authority for BELLA catalog, stock, invoices, payments, and the GL. Storefront data has a separate authority until G4. Cutover requires one approved inventory writer and a contract for idempotent checkout, stock, and fulfillment across the channels.
- First-owner provisioning is an offline operation against an explicit database. The transaction creates the user, retail business, location, membership, default accounts and audit record. The synthetic demo is explicit, uses a separate default data file, and demo IDs are denied when demo mode is off.
- Catalog import stages no data during preview. A scope-bound digest identifies the reviewed rows. Commit checks the digest and revalidates conflicts inside the catalog transaction. Opening quantities and valuations use the same ledger path as single-SKU creation. An import audit event and idempotency record carry lineage.
- A full-database backup spans every business. Browser backup operations require an owner of every business on that instance. The machine operator runs restore into a fresh local file and reviews the verified snapshot before any cutover. Encrypted retention, media/key recovery, and cutover are separate gates.
- The feature branch disables Vercel's automatic Git deploys. Private access beyond loopback, proxy/TLS topology, authentication rate limits/MFA, and production migration require an agreed release design.
