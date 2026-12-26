# Search indexing

Product metadata and JSON-LD use published catalog data only. Variant offers reflect the current published price and available quantity. Product descriptions are escaped before embedding in HTML. The sitemap lists public storefronts and published products. Private routes are excluded from the robots policy.

Set NEXT_PUBLIC_SITE_URL to the approved HTTPS production origin before release. The default is https://kapdamafia.vercel.app. Vercel preview and development environments disallow indexing and emit an empty sitemap. Search indexing is not an access control mechanism.
