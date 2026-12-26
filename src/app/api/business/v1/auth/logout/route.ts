import { NextRequest, NextResponse } from 'next/server';
import { revokeSession, SESSION_COOKIE_NAME } from '@/lib/bella-os/auth';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    await revokeSession(raw);
    const res = NextResponse.json({ ok: true });
    res.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: '',
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    return res;
  } catch (err) {
    return handleBellaApiError(err);
  }
}
