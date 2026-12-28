import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import { deleteRole, listRoles, upsertRole } from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requirePermission('staff.manage', req);
  if ('response' in auth) return auth.response;
  const roles = await listRoles();
  return NextResponse.json({ roles });
}

export async function POST(req: Request) {
  const auth = await requirePermission('staff.manage', req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      id?: string;
      name: string;
      description?: string;
      permissions: string[];
    };
    if (!body.name || !Array.isArray(body.permissions)) {
      return NextResponse.json({ error: 'Role name and permissions array are required.' }, { status: 400 });
    }
    const role = await upsertRole(body);
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'role.upsert',
      resource: 'os_roles',
      resource_id: role.id,
      details: { name: role.name, permissions_count: role.permissions.length },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ role });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save role' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requirePermission('staff.manage', req);
  if ('response' in auth) return auth.response;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Role id required' }, { status: 400 });
  await deleteRole(id);
  await logAudit({
    actor_email: auth.session.email,
    actor_role: auth.session.role,
    action: 'role.delete',
    resource: 'os_roles',
    resource_id: id,
    ip_address: getClientIp(req),
  });
  return NextResponse.json({ ok: true });
}
