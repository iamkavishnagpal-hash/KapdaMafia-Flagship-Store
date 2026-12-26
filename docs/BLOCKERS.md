# Release blockers
- Obtain owner-approved catalog, campaign media, price and stock records.
- Review and apply migrations to an isolated staging database. Isolated PostgreSQL 17.9 tests passed locally; staging compatibility and approval remain pending.
- Approve tax, shipping rates, COD eligibility, reservation expiry and staff confirmation. Configure abuse protection and a scheduled expiry worker before enabling COD.
- Select and verify prepaid payment, shipping, email and returns/refund integrations. These are not live.
- Resolve OS-owned Google font build dependencies and generated OS route type errors with Antigravity.
