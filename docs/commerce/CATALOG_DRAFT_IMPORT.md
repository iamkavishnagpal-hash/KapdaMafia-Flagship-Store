# Catalog draft import

The trusted database operator can generate a reviewable PostgreSQL transaction from owner-provided JSON.

```sh
node scripts/catalog-draft-sql.cjs owner-catalog.json > catalog-drafts.sql
```

Input is an array of products. Each product requires `slug`, `title`, `description`, `world`, `category`, `fit`, `variants` and `media`. A variant requires `sku`, `size`, `color`, `colorHex` and integer `pricePaise`, with optional `barcode`. Media requires an HTTPS `url`, `alt`, `view` and `provenance`, with optional `color` matching a variant. Supported values are checked against the script and database schema.

The generator never connects to a database. Review the SQL and apply only to an approved staging database through the trusted operator workflow. Existing slugs, SKUs or barcodes cause the transaction to fail. Protect the input and output files as business data.

Imports create drafts with unapproved prices and media. They do not publish products or create stock. The owner must verify prices, rights and color photographs, record actual inventory through the canonical inventory workflow, and explicitly approve publication. No example products are seeded.
