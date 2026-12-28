import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { hashPassword } from '@/lib/os-db/auth';
import { logAudit } from '@/lib/os-db/audit';
import { createStaffUser, listUsers, updateStaffUser } from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(['owner'], req);
  if ('response' in auth) return auth.response;

  const users = await listUsers();
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(['owner'], req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: 'owner' | 'manager' | 'cashier';
      role_id?: string;
    };
    if (!body.name || !body.email || !body.password || body.password.length < 6) {
      return NextResponse.json(
        { error: 'Name, email, and password (min 6 chars) are required.' },
        { status: 400 }
      );
    }
    const user = await createStaffUser({
      name: body.name,
      email: body.email,
      password_hash: hashPassword(body.password),
      role: body.role && ['owner', 'manager', 'cashier'].includes(body.role) ? body.role : 'cashier',
      role_id: body.role_id,
    });
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'staff.create',
      resource: 'os_users',
      resource_id: user.id,
      details: { email: user.email, role: user.role },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create staff user' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(['owner'], req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      id?: string;
      role?: 'owner' | 'manager' | 'cashier';
      role_id?: string;
      active?: boolean;
      new_password?: string;
    };
    if (!body.id) {
      return NextResponse.json({ error: 'Staff user id is required.' }, { status: 400 });
    }
    if (body.id === auth.session.userId && body.active === false) {
      return NextResponse.json({ error: 'Cannot disable your own active owner account.' }, { status: 400 });
    }
    await updateStaffUser(body.id, {
      role: body.role,
      role_id: body.role_id,
      active: body.active,
      password_hash: body.new_password && body.new_password.length >= 6 ? hashPassword(body.new_password) : undefined,
    });
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'staff.update',
      resource: 'os_users',
      resource_id: body.id,
      details: { role: body.role, active: body.active, password_changed: Boolean(body.new_password) },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update staff user' },
      { status: 500 }
    );
  }
}
