import { NextResponse } from 'next/server';
import { dbOne, getDbStatusInfo } from '@/lib/os-db/client';
import { isOsRole } from '@/lib/os-db/permissions';
import { requireAdmin } from '@/lib/os-db/api-guard';
import {
  SESSION_COOKIE,
  signSessionToken,
  verifyPassword,
} from '@/lib/os-db/auth';

export async function GET() {
  const auth = await requireAdmin();
  if ('response' in auth) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user: auth.session });
}

export async function POST(req: Request) {
  try {
    if ((process.env.VERCEL && !getDbStatusInfo().persistent) ||
        !(process.env.OS_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET) ||
        (process.env.OS_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET || '').length < 32) {
      return NextResponse.json({ error: 'Admin setup is incomplete. Contact the owner.' }, { status: 503 });
    }
    const body = (await req.json()) as { email?: string; password?: string };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || email.length > 254 || !password || password.length > 256) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }
    if (process.env.NODE_ENV === 'production' &&
        ((email === 'owner@kapdamafia.in' && password === 'admin123') ||
         (email === 'cashier@kapdamafia.in' && password === 'pos123'))) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    const user = await dbOne<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: string;
      active: number;
    }>('SELECT * FROM os_users WHERE lower(email) = ? LIMIT 1', [email]);

    if (!user || !Number(user.active) || !isOsRole(user.role) || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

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
