import { NextResponse } from 'next/server';
import { getAdminSession, type AdminSession } from './auth';
import { verifySameOrigin } from './security';

export type StaffRole = 'owner' | 'manager' | 'cashier';

export async function requireAdmin(
  allowedRoles?: StaffRole[],
  req?: Request
): Promise<{ ok: true; session: AdminSession } | { ok: false; response: NextResponse }> {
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

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden. Requires role: ${allowedRoles.join(' or ')}.` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session };
}
