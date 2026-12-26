# Read-only storefront capacity testing

Run against a local production build first. Start the app on 127.0.0.1:33220, then run `node scripts/load-public-catalog.cjs`. The script sends GET requests to public storefront routes only. It reports throughput, status counts, errors and latency percentiles. Results include response-body transfer time.

For an authorized isolated staging environment, set KM_LOAD_ORIGIN and KM_LOAD_APPROVED_STAGING_ORIGIN to the same HTTPS origin and KM_LOAD_STAGING_APPROVED=true. Obtain the environment owner’s approval before running. KM_LOAD_CONCURRENCY defaults to 10 and is capped at 100. KM_LOAD_SECONDS defaults to 15 and is capped at 120.

The test does not submit orders, payments or mutations. It does not measure browser Core Web Vitals. Increase traffic gradually with staging monitoring and record database load, cache state and deployment capacity separately. Daily visitor estimates alone do not establish peak concurrency.

The recorded local production-build baseline used 10 concurrent workers for 10 seconds with no configured catalog or database. It measures only this machine and unconfigured public routes. It does not establish staging capacity, checkout throughput or Core Web Vitals.
