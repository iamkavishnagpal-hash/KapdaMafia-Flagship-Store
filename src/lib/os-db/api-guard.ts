import { NextResponse } from 'next/server';
import { getAdminSession, type AdminSession } from './auth';

export async function requireAdmin(): Promise<
  { ok: true; session: AdminSession } | { ok: false; response: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized. Please sign in to Kapda Mafia OS.' }, { status: 401 }),
    };
  }
  return { ok: true, session };
}
