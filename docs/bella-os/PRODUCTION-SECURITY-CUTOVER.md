# Production table security cutover — applied 2026-12-28

Before the cutover, all nine `public.os_*` tables were flagged critical for disabled RLS and granted direct access to `anon` and `authenticated`. The existing `os-db-bridge` Edge Function has a hardcoded bridge secret and runs request-supplied SQL. Its secret and source are not copied here.

## Owner decision and execution

The owner explicitly approved the server-only table policy and security hardening. The app accesses OS tables from a server-side bridge, so the applied policy is **no direct anon/authenticated table access**. Read-only inspection established that the bridge connects as the `postgres` role, which bypasses RLS. The following migration was applied to the live Supabase project `kapda-mafia-os` (`xrloytmfixooyxcwiqrf`) as `bella_os_server_only_rls_20261228`:

```sql
REVOKE ALL ON TABLE
  public.os_users, public.os_settings, public.os_products,
  public.os_parties, public.os_invoices, public.os_purchases,
  public.os_expenses, public.os_payments, public.os_stock_ledger
FROM anon, authenticated;

ALTER TABLE public.os_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.os_stock_ledger ENABLE ROW LEVEL SECURITY;
```

Post-migration read-only SQL verified `relrowsecurity=true` and no `anon` or `authenticated` SELECT privilege on all nine tables; `anon` INSERT was also false. Supabase Security Advisor then reported zero issues. A fresh live admin page load still showed the existing 20-product catalog, establishing bridge read continuity. No rows were intentionally updated or deleted. These checks do not prove bridge security or tenant isolation.

**Recovery limitation:** no verified pre-change backup was available through the connected tools, and no local database credentials/backup CLI were present. Do not claim restore readiness. Obtain and test an owner-controlled database backup before the next schema, credential or bridge cutover.

The bridge key must be rotated into protected configuration at both ends. Replace the arbitrary-SQL bridge with a narrowly scoped server-only protocol or private database connection before real business data is used. Remove seed accounts and sample tax/stock through a reviewed owner onboarding and migration flow. Vercel project environment metadata currently lists bridge and Supabase variables but no `OS_SESSION_SECRET`; no secret values were read for this check.

Rollback is not an automatic `DISABLE ROW LEVEL SECURITY`: that would reopen direct public access. If an approved client path fails, diagnose its role/policy and use a time-limited repair plan without exposing the tables to anon.
