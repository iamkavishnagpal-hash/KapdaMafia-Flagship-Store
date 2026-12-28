import { NextResponse } from 'next/server';
import { dbOne } from '@/lib/os-db/client';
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
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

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
