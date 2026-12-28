# ADR 003 — Live admin scope and publish boundary

Status: local implementation, production pending.

The currently deployed admin's single global data set cannot safely model multiple independent businesses. A UI business switcher alone would expose and mix records. Business ID must be server-derived from active membership, and all catalog, inventory, orders, finance and site content rows need scoped constraints and queries before enabling a second business. Kapda Mafia and Shoes Mafia can be brands under one entity or separate entities; that relationship is configuration, not a hardcoded assumption.

The first integration increment adds server-enforced role capabilities and a revisioned Website Studio copy flow without changing the existing public page structure. Published content remains the only public read model. Future tenant migration must use a backup, row mapping, dry run, count/stock/financial reconciliation, rollback and negative cross-business tests. No parallel stock authorities or automatic live cutover.
