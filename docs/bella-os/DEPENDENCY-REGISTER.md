# BELLA OS dependency register (in progress)

Versions and licenses below were read from the installed package manifests in this isolated worktree. This is a register, not a completed source/security audit or a declaration of subscription independence.

| Component / source | Installed version / license | Required local role | Network or paid boundary | Security review | Replacement / export |
| --- | --- | --- | --- | --- | --- |
| Next.js (`vercel/next.js`) | 16.3.0 / MIT | Web runtime | Local Node server works; Vercel hosting is optional and may incur fees | App auth and route review in progress | Same APIs can run on owned Node host; code in Git |
| React (`facebook/react`) | 19.2.8 / MIT | UI | No service dependency | UI permissions are only a display aid; server enforcement required | Source and data remain portable |
| libSQL client (`tursodatabase/libsql-client-ts`) | 0.18.0 / MIT | Current local SQLite adapter | Local file mode; Turso remote mode optional | Current financial write atomicity is insufficient | SQLite export; PostgreSQL migration required for core pilot |
| node-postgres (`brianc/node-postgres`) | 8.23.1 / MIT | PostgreSQL adapter | Self-hosted PostgreSQL possible; hosting/hardware costs apply | Connection/TLS and least-privilege role pending | PostgreSQL dump/CSV |
| Supabase JS (`supabase/supabase-js`) | 2.116.0 / MIT | Existing optional integration | Supabase hosting optional and may incur fees | Public OS tables lack RLS; bridge accepts arbitrary SQL | Direct owned PostgreSQL target |
| Playwright (`microsoft/playwright`) | 1.65.1 / Apache-2.0 | Local QA | Browser download optional | Synthetic tests only | Replace with other browser QA tool |
| Lucide React (`lucide-icons/lucide`) | 1.31.0 / ISC | Admin icons | No service dependency | Package source audit pending | Inline owned icons |

The existing Supabase Edge Function also imports `postgres@3.4.5`; its license/dependency audit and key rotation are pending. Vercel Blob, payments, shipping, domains, internet, hardware and electricity can create external costs and are not part of a zero-cost guarantee. Essential offline business workflows have **not** passed disconnection, restart, backup and reconciliation tests in this live-admin implementation.
