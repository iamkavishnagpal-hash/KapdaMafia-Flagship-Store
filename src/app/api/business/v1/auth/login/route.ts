import { NextRequest, NextResponse } from 'next/server';
import { ensureBellaSchema } from '@/lib/bella-os/db';
import { ensureDemoSeeded } from '@/lib/bella-os/seed';
import { bellaDemoEnabled, bellaUserEnabled } from '@/lib/bella-os/demo';
import {
  buildSessionCookieOptions,
  createSession,
  verifyPassword,
  writeAuditEvent,
} from '@/lib/bella-os/auth';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: string; password?: string } | null;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || email.length > 254 || !password || password.length > 256) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }
    if (bellaDemoEnabled()) await ensureDemoSeeded();

    const db = await ensureBellaSchema();
    const uRes = await db.execute({
      sql: 'SELECT id, email, full_name, password_hash, is_active FROM users WHERE lower(email) = ?',
      args: [email],
    });
    if (uRes.rows.length === 0 || Number(uRes.rows[0].is_active) !== 1 || !bellaUserEnabled(String(uRes.rows[0].id))) {
      await writeAuditEvent({
        action: 'auth.login_failed',
        targetType: 'user',
        targetId: 'unknown',
        detail: { reason: 'user_not_found' },
      });
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const user = uRes.rows[0];
    if (!verifyPassword(password, String(user.password_hash))) {
      await writeAuditEvent({
        actorUserId: String(user.id),
        action: 'auth.login_failed',
        targetType: 'user',
        targetId: String(user.id),
        detail: { reason: 'bad_password' },
      });
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const memRes = await db.execute({
      sql: `SELECT business_id, default_location_id FROM memberships
            WHERE user_id = ? AND is_active = 1 ORDER BY created_at ASC LIMIT 1`,
      args: [String(user.id)],
    });
    if (memRes.rows.length === 0) {
      return NextResponse.json({ error: 'No active business membership assigned' }, { status: 403 });
    }

    const businessId = String(memRes.rows[0].business_id);
    const locationId = memRes.rows[0].default_location_id ? String(memRes.rows[0].default_location_id) : null;
    const { token, expiresAt } = await createSession(String(user.id), businessId, locationId);

    await writeAuditEvent({
      businessId,
      actorUserId: String(user.id),
      action: 'auth.login_success',
      targetType: 'session',
      targetId: String(user.id),
    });

    const res = NextResponse.json({
      ok: true,
      user: { id: String(user.id), email: String(user.email), fullName: String(user.full_name) },
      activeBusinessId: businessId,
    });
    res.cookies.set(token ? { ...buildSessionCookieOptions(expiresAt), value: token } : { name: 'bella_os_session', value: '' });
    return res;
  } catch (err) {
    return handleBellaApiError(err);
  }
}
