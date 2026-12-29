import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import {
  createOrUpdateLeave,
  generateMonthlyPayroll,
  listAttendance,
  listEmployees,
  listLeaves,
  listPayroll,
  markAttendance,
  upsertEmployee,
} from '@/lib/os-db/erp-repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requirePermission('hr.manage', req);
  if ('response' in auth) return auth.response;

  const [employees, attendance, leaves, payroll] = await Promise.all([
    listEmployees(),
    listAttendance(),
    listLeaves(),
    listPayroll(),
  ]);
  return NextResponse.json({ employees, attendance, leaves, payroll });
}

export async function POST(req: Request) {
  const auth = await requirePermission('hr.manage', req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as { kind?: string; [k: string]: unknown };
    if (body.kind === 'employee') {
      const emp = await upsertEmployee(body as never);
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'hr.employee_upsert',
        resource: 'os_employees',
        resource_id: emp.emp_code,
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ employee: emp });
    }
    if (body.kind === 'attendance') {
      const att = await markAttendance(body as never);
      return NextResponse.json({ attendance: att });
    }
    if (body.kind === 'leave') {
      await createOrUpdateLeave({ ...body, approved_by: auth.session.email } as never);
      return NextResponse.json({ ok: true });
    }
    if (body.kind === 'payroll') {
      const monthKey = String(body.month_key || new Date().toISOString().slice(0, 7));
      const payroll = await generateMonthlyPayroll(monthKey);
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'hr.payroll_generate',
        resource: 'os_payroll',
        resource_id: monthKey,
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ payroll });
    }
    return NextResponse.json({ error: 'Unknown HR action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'HR error' }, { status: 500 });
  }
}
