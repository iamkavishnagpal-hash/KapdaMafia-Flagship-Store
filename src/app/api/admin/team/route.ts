import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { hashPassword } from '@/lib/os-db/auth';
import { dbAll, dbOne } from '@/lib/os-db/client';
import { isOsRole } from '@/lib/os-db/permissions';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin('team.manage');
  if ('response' in auth) return auth.response;
  const users = await dbAll('SELECT id, name, email, role, active, created_at FROM os_users ORDER BY created_at ASC');
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const auth = await requireAdmin('team.manage');
  if ('response' in auth) return auth.response;
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = body.role;
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 || password.length < 12 || password.length > 256 ||
      !isOsRole(role) || role === 'owner') {
    return NextResponse.json({ error: 'Valid name, email, non-owner role and password of at least 12 characters required.' }, { status: 400 });
  }
  const existing = await dbOne('SELECT id FROM os_users WHERE lower(email) = ? LIMIT 1', [email]);
  if (existing) return NextResponse.json({ error: 'Email already exists.' }, { status: 409 });
  const id = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await dbAll('INSERT INTO os_users (id, name, email, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
    [id, name, email, hashPassword(password), role, 1, now]);
  return NextResponse.json({ user: { id, name, email, role, active: true, created_at: now } }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin('team.manage');
  if ('response' in auth) return auth.response;
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  const id = typeof body.id === 'string' ? body.id : '';
  if (!id || id === auth.session.userId) return NextResponse.json({ error: 'Cannot change your own access here.' }, { status: 400 });
  const current = await dbOne<{ role: string; active: number }>('SELECT role, active FROM os_users WHERE id = ? LIMIT 1', [id]);
  if (!current) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  if (current.role === 'owner') return NextResponse.json({ error: 'Owner access cannot be changed here.' }, { status: 403 });
  if (body.role !== undefined && (!isOsRole(body.role) || body.role === 'owner')) {
    return NextResponse.json({ error: 'Invalid staff role.' }, { status: 400 });
  }
  if (body.active !== undefined && typeof body.active !== 'boolean') {
    return NextResponse.json({ error: 'Invalid active flag.' }, { status: 400 });
  }
  const role = body.role ?? current.role;
  const active = body.active === undefined ? Number(current.active) : body.active ? 1 : 0;
  await dbAll('UPDATE os_users SET role = ?, active = ? WHERE id = ? AND role <> ? RETURNING id', [role, active, id, 'owner']);
  return NextResponse.json({ ok: true });
}
