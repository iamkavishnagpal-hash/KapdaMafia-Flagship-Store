import { NextResponse } from 'next/server';
import { getAdminSession, type AdminSession } from './auth';
import { getRolePermissionsByUser } from './repository';
import { verifySameOrigin } from './security';
import type { PermissionKey } from './permissions';

export type StaffRole = 'owner' | 'manager' | 'cashier';

export async function requireAdmin(
  allowedRoles?: StaffRole[],
  req?: Request
): Promise<{ ok: true; session: AdminSession; permissions: string[] } | { ok: false; response: NextResponse }> {
  if (req && !verifySameOrigin(req)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 }),
    };
  }

  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized. Please sign in to Kapda Mafia OS.' }, { status: 401 }),
    };
  }

  const permissions = await getRolePermissionsByUser(session.userId, session.role);

  if (allowedRoles && !allowedRoles.includes(session.role) && session.role !== 'owner') {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden. Requires role: ${allowedRoles.join(' or ')}.` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session, permissions };
}

export async function requirePermission(
  permission: PermissionKey,
  req?: Request
): Promise<{ ok: true; session: AdminSession; permissions: string[] } | { ok: false; response: NextResponse }> {
  const auth = await requireAdmin(undefined, req);
  if (!auth.ok) return auth;

  if (!auth.permissions.includes(permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Access denied. Missing Shopify permission: ${permission}` },
        { status: 403 }
      ),
    };
  }
  return auth;
}
