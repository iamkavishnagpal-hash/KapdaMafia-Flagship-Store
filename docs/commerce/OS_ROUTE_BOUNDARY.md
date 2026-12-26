# OS route boundary

The public storefront deployment returns 404 for /os and /api/os routes. Local Next.js development on loopback can still render OS work. This is a temporary release boundary while the OS team integrates staff identity.

Before replacing the boundary, coordinate with Antigravity on staff sign-in, session verification, location-scoped permissions, approval issuance and audit logging. Authorize every server action and data endpoint independently. A route proxy alone does not secure server actions or direct database access. Customer sessions must not grant staff access. Test anonymous access, revoked grants and cross-location access in staging.
