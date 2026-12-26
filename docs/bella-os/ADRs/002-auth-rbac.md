# ADR-002: Server-Derived Authentication, Multi-Business Scope & RBAC

- **Status**: Accepted (G1)
- **Date**: 2026-12-27
- **Context**: Private OS routes and APIs must deny by default. Client-supplied `businessId` is treated strictly as a requested scope, never as authority.
- **Decision**:
  1. Passwords hashed with Node `crypto.scryptSync` (per-user 16-byte random salt, 64-byte derived key) verified with `crypto.timingSafeEqual`.
  2. Random 32-byte opaque session tokens stored **hashed (SHA-256)** in `sessions` table; raw token delivered only in an `HttpOnly; SameSite=Lax; Path=/` cookie (`bella_os_session`; `Secure` in production HTTPS).
  3. Every `/api/business/v1/*` endpoint resolves `user`, `membership`, `role`, and `business_id` server-side from the session. Cross-tenant access attempts return `403` or `404` scoped.
  4. Supported roles: `owner`, `manager`, `cashier`, `accountant`, `stock`, `auditor`.
  5. Sessions can switch active business only if the user holds an active `membership` for the target business.
  6. Privileged mutations (`backup`, `opening_stock`, `sale_post`, `business_create`) write append-only `audit_events`.
