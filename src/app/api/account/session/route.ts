import { requestPermit, permitFailure } from '@/lib/commerce/request-permit';
import { NextResponse } from 'next/server';
import { authRequest, cookieValue, customerAuthConfig, verifiedCustomer } from '@/lib/commerce/customer-auth';
import { readBody, record, sameOrigin } from '@/lib/commerce/checkout-server';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function setSession(response: NextResponse, session: Record<string,unknown> | null, request: Request) {
  const secure = new URL(process.env.COMMERCE_PUBLIC_ORIGIN || request.url).protocol === 'https:';
  const common = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  response.cookies.set('km_customer_access', typeof session?.access_token === 'string' ? session.access_token : '',
    { ...common, maxAge: session ? Math.min(Number(session.expires_in) || 3600, 86400) : 0 });
  response.cookies.set('km_customer_refresh', typeof session?.refresh_token === 'string' ? session.refresh_token : '',
    { ...common, maxAge: session ? 604800 : 0 });
  return response;
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const config = customerAuthConfig();
  if (!config) return reply({ enabled: false }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body)) return reply({ error: 'Invalid request' }, 400);
  if (body.action === 'logout') {
    const access = cookieValue(request, 'km_customer_access');
    if (access) await authRequest('logout?scope=local', {}, access);
    return setSession(reply({ signedIn: false }), null, request);
  }
  if (body.action === 'capabilities') return reply({ enabled: true, signup: config.signup });
  if (body.action === 'session') {
    const user = await verifiedCustomer(request);
    if (user) return reply({ signedIn: true, id: user.id, email: user.email, signup: config.signup });
    const refresh = cookieValue(request, 'km_customer_refresh');
    if (!refresh) return setSession(reply({ signedIn: false, signup: config.signup }), null, request);
    if (refresh.length > 8192) return setSession(reply({ signedIn: false }), null, request);
    const permit = await requestPermit('session', refresh);
    if (permit !== 'allow') return permitFailure(permit);
    const session = await authRequest('token?grant_type=refresh_token', { refresh_token: refresh });
    if (!session || typeof session.access_token !== 'string' || typeof session.refresh_token !== 'string' ||
      !record(session.user) || !session.user.email_confirmed_at || typeof session.user.email !== 'string')
      return setSession(reply({ signedIn: false, signup: config.signup }), null, request);
    return setSession(reply({ signedIn: true, id: session.user.id, email: session.user.email, signup: config.signup }), session, request);
  }
  if (body.action !== 'login' && body.action !== 'signup') return reply({ error: 'Invalid request' }, 400);
  if (body.action === 'signup' && !config.signup) return reply({ error: 'Registration unavailable' }, 503);
  if (typeof body.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) ||
    typeof body.password !== 'string' || body.password.length < (body.action === 'signup' ? 12 : 1) || body.password.length > 128)
    return reply({ error: 'Enter a valid email and password of at least 12 characters' }, 400);
  const permit = await requestPermit(body.action, body.email);
  if (permit !== 'allow') return permitFailure(permit);
  const data = await authRequest(body.action === 'login' ? 'token?grant_type=password' : 'signup',
    { email: body.email.trim(), password: body.password });
  if (body.action === 'signup') return reply({ message: 'If registration is available, check your email for confirmation.' });
  if (!data || typeof data.access_token !== 'string' || typeof data.refresh_token !== 'string' ||
    !record(data.user) || !data.user.email_confirmed_at || typeof data.user.email !== 'string')
    return reply({ error: 'Sign-in failed or email is unconfirmed' }, 401);
  return setSession(reply({ signedIn: true, id: data.user.id, email: data.user.email, signup: config.signup }), data, request);
}
