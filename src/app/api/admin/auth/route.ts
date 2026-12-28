import { NextResponse } from 'next/server';
import { dbOne } from '@/lib/os-db/client';
import { logAudit } from '@/lib/os-db/audit';
import { checkRateLimit, getClientIp, verifySameOrigin } from '@/lib/os-db/security';
import {
  getAdminSession,
  SESSION_COOKIE,
  signSessionToken,
  verifyPassword,
} from '@/lib/os-db/auth';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user: session });
}

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin login blocked.' }, { status: 403 });
  }
  const ip = getClientIp(req);
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    const rl = checkRateLimit(`login:${ip}:${email}`, 6, 15 * 60_000);
    if (!rl.allowed) {
      await logAudit({
        actor_email: email || 'unknown',
        actor_role: 'anonymous',
        action: 'auth.rate_limited',
        resource: 'os_users',
        ip_address: ip,
      });
      return NextResponse.json(
        { error: `Too many login attempts. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const user = await dbOne<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: 'owner' | 'manager' | 'cashier';
      active: number;
    }>('SELECT * FROM os_users WHERE lower(email) = ? LIMIT 1', [email]);

    if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
      await logAudit({
        actor_email: email,
        actor_role: 'anonymous',
        action: 'auth.login_failed',
        resource: 'os_users',
        ip_address: ip,
      });
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    await logAudit({
      actor_email: user.email,
      actor_role: user.role,
      action: 'auth.login_success',
      resource: 'os_users',
      resource_id: user.id,
      ip_address: ip,
    });

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const res = NextResponse.json({
      authenticated: true,
      user: { userId: user.id, email: user.email, name: user.name, role: user.role },
    });
    const isHttps =
      req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Login failed' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
