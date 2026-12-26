# ADR-001: Canonical Local Transactional Store & Isolation Boundary

- **Status**: Accepted (P0/G1-G2)
- **Date**: 2026-12-27
- **Context**: `kapda-mafia` already ships `@libsql/client` (`^0.18.0`) with zero external database dependency required for local operation. A separate PostgreSQL instance is not required to run locally on a single-shop Windows/LAN machine, and we must NOT touch the storefront's `kapda_mafia.db` or require paid cloud SaaS.
- **Decision**:
  1. Use an isolated local libSQL/SQLite database at `data/bella_os.db` (configurable via `BELLA_OS_DB_PATH`) with `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, and `PRAGMA busy_timeout = 5000`.
  2. All multi-table writes (sales, invoices, payments, stock movements, balanced GL journals, idempotency keys, outbox, audit) execute inside a single `BEGIN IMMEDIATE` SQLite transaction via `db.transaction('write')`.
  3. Schema migrations are explicit, versioned, and idempotent (`schema_migrations` table), never relying on silent schema drift.
  4. All monetary values are stored as exact integer **paise** (minor units, `INR * 100`). Zero floating-point arithmetic is permitted in quote/invoice/GL math.
  5. When migrating to multi-node PostgreSQL in later production scaling, the repository layer in `src/lib/bella-os/` is already isolated behind typed service functions.
- **Tradeoffs**: Single-writer WAL handles LAN POS easily with sub-millisecond reads and atomic commits. Cloud multi-region HA requires PostgreSQL migration at G11.
- **Security**: `data/bella_os.db` and `data/backups/` are local owner-controlled files, never exposed publicly and excluded from Git.
