# BELLA OS threat model — 2026-12-28

## Scope and trust boundaries

The public storefront, private admin session, Next.js server, Supabase Edge Function bridge, Postgres OS tables, and optional third-party integrations are separate boundaries. The current OS tables form one global workspace; they do not enforce business, brand or location isolation. Four or five stores and franchise users require explicit tenant membership and server-derived scope before real records can be added.

This is a defensive scenario review from code, configuration metadata and read-only live checks. No exploit attempt, credential guessing or load attack was run against production. No system can be guaranteed breach-proof.

| Attack or failure path | Likely impact and detection point | Current control and evidence | Required control and verification |
| --- | --- | --- | --- |
| Anonymous client queries OS tables through exposed API | Reads or changes commercial and staff records at database boundary | Nine `os_*` tables now have RLS enabled and anon/authenticated grants revoked; post-change SQL and Security Advisor clean | Keep grants and RLS in migration tests; verify after every schema change |
| Bridge key leaks or a bridge caller is compromised | Arbitrary request-supplied SQL executes as privileged `postgres`; full OS data and schema at risk | Static key check and JWT setting exist, but bridge source contains a hardcoded key and uses `postgres.unsafe`; **critical open risk** | Replace SQL transport with allowlisted operations and least-privilege DB role, rotate key, deny public bridge calls, add negative authorization tests and audit logs |
| Known seed owner/cashier credentials or session cookie abuse | Unapproved admin access, product/content changes and financial writes | Seed accounts exist in live DB; feature branch rejects seed passwords in production and requires stronger secret, but is not deployed; Vercel metadata lists no `OS_SESSION_SECRET` | Owner-held account enrollment, unique password rotation, MFA, durable secret, rate limits, CSRF/session review, invalidation of prior sessions; verify owner recovery before cutover |
| Franchise or store user changes an ID to another business | Cross-store orders, stock, customer or P&L exposure | Current table rows and APIs are global; feature branch roles are workspace-wide only | Add legal entity/business/location keys and memberships; derive scope from session; foreign keys, scoped queries, per-tenant negative tests and export tests |
| Two POS terminals sell final unit at once or process crashes between writes | Oversell, invoice/payment/ledger mismatch | Current live write path is not one atomic transaction | Post stock, invoice, payment and balanced journal in one transaction; idempotency key; concurrent and restart tests against production-equivalent database |
| Crafted CSV/XLSX or media upload | Invalid prices/stock, formula injection on export, stored script or malware | Feature branch makes import draft-only and ignores opening stock; no comprehensive upload review completed | Bound size/type/rows, parse safely, sanitize render/export, quarantine assets, owner approval for stock opening; malicious-fixture tests |
| Integration webhook replay or spoofing | Duplicate orders or stock decrements | No verified production webhook contract | Signature and timestamp verification, idempotent event log, scoped credentials, replay and out-of-order tests |
| Database loss, ransomware or bad migration | Multi-store outage and irreversible accounting loss | No verified backup/restore evidence for current live database | Encrypted off-host owner-controlled backups, restore drills, recovery objective, tested rollback and immutable audit retention |
| Missing monitoring or privileged action audit | Breach remains undetected; no reliable incident timeline | Security Advisor catches configuration issues, but app/bridge event monitoring is unverified | Alert on failed logins, permission changes, bridge anomalies, bulk exports and posting errors; store tamper-evident audit events with retention |

## Cutover gates

1. Replace privileged arbitrary-SQL bridge and rotate credentials without locking out the owner.
2. Build real owner onboarding and retire seed credentials/data through a reviewed migration.
3. Test tenant isolation, atomic posting, and backup/restore with synthetic and staging fixtures.
4. Stage the BELLA admin branch, run desktop/mobile/keyboard and access-control checks, then seek a deliberate production cutover. No production data or financial posting should be treated as certified before these gates pass.
