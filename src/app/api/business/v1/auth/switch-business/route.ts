import { NextRequest, NextResponse } from 'next/server';
import { requireSession, writeAuditEvent } from '@/lib/bella-os/auth';
import { ensureBellaSchema } from '@/lib/bella-os/db';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = (await req.json().catch(() => null)) as { businessId?: string } | null;
    const targetBusinessId = body?.businessId?.trim();
    if (!targetBusinessId) {
      return NextResponse.json({ error: 'businessId is required' }, { status: 400 });
    }

    const db = await ensureBellaSchema();
    const memRes = await db.execute({
      sql: `SELECT default_location_id, role FROM memberships
            WHERE user_id = ? AND business_id = ? AND is_active = 1`,
      args: [session.userId, targetBusinessId],
    });
    if (memRes.rows.length === 0) {
      return NextResponse.json({ error: 'Access denied to requested business' }, { status: 403 });
    }

    const defaultLoc = memRes.rows[0].default_location_id ? String(memRes.rows[0].default_location_id) : null;
    await db.execute({
      sql: 'UPDATE sessions SET active_business_id = ?, active_location_id = ? WHERE token_hash = ?',
      args: [targetBusinessId, defaultLoc, session.tokenHash],
    });

    await writeAuditEvent({
      businessId: targetBusinessId,
      actorUserId: session.userId,
      action: 'auth.switch_business',
      targetType: 'business',
      targetId: targetBusinessId,
    });

    return NextResponse.json({ ok: true, activeBusinessId: targetBusinessId });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
