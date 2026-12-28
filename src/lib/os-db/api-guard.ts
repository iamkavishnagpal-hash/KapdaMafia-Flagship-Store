import { NextResponse } from 'next/server';
import { getAdminSession, type AdminSession } from './auth';
import { dbOne } from './client';
import { can, isOsRole, type OsPermission } from './permissions';

export async function requireAdmin(permission?: OsPermission): Promise<
  { ok: true; session: AdminSession } | { ok: false; response: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized. Please sign in to Kapda Mafia OS.' }, { status: 401 }),
    };
  }
  // A signed cookie is not authority after an account is disabled or its role changes.
  const user = await dbOne<{ id: string; email: string; name: string; role: string; active: number }>(
    'SELECT id, email, name, role, active FROM os_users WHERE id = ? LIMIT 1',
    [session.userId]
  );
  if (!user || !Number(user.active) || !isOsRole(user.role)) {
    return { ok: false, response: NextResponse.json({ error: 'Session expired or revoked.' }, { status: 401 }) };
  }
  if (permission && !can(user.role, permission)) {
    return { ok: false, response: NextResponse.json({ error: 'You do not have access to this action.' }, { status: 403 }) };
  }
  return { ok: true, session: { ...session, email: user.email, name: user.name, role: user.role } };
}
