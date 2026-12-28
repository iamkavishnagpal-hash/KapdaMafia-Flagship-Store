# Proposed production security cutover — not executed

Observed 2026-12-28: all nine `public.os_*` tables are flagged critical for disabled RLS. The existing `os-db-bridge` Edge Function has a hardcoded bridge secret and runs request-supplied SQL. Its source is not copied here. No production data, credential or table policy was changed during this milestone.

## Owner decision required

The current app accesses OS tables from a server-side bridge, so the proposed policy is **no direct anon/authenticated table access**. If another approved client needs direct table access, its exact role and row policies must be designed first. Before execution, take a verified backup, identify the bridge's database role, confirm whether it bypasses RLS, set a maintenance window, and smoke-test storefront/admin reads plus rollback.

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

No anon/authenticated policy is proposed. Owner approval is required before running this on the live project. The bridge key must be rotated into protected environment configuration at both ends. The bridge's arbitrary-SQL interface needs replacement with a narrowly scoped server-only protocol or direct private database connection before real business data is used. The seed accounts and sample tax/stock values must also be removed through a reviewed onboarding/migration flow.

Rollback is not an automatic `DISABLE ROW LEVEL SECURITY`: that would reopen direct public access. If smoke tests fail, diagnose the bridge role/policy and use an owner-approved, time-limited rollback plan without exposing the tables to anon.
