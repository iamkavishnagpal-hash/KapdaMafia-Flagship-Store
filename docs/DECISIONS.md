# Decisions
- Editorial minimal direction uses warm paper, charcoal and deep red, with an optional persisted dark theme. Typography and original abstract artwork carry the home until approved campaign media exists.
- CSS modules keep journey styles scoped. Reduced motion and keyboard focus are supported.
- Subjective design feasibility scores are impact 4, fit 5, feasibility 5, performance 5, consistency risk 2, giving 17. Validate with customer testing.
- Catalog and checkout share PostgreSQL records. Prices and stock are verified in the database. Browser prices are estimates.
- Guest tracking uses a random private capability stored only as a hash on the server. Never put it in a URL or logs.
- Antigravity owns OS code. Coordinate contract changes before consuming new RPCs.
