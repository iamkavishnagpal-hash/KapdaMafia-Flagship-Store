import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { ensureBellaSchema } from '@/lib/bella-os/db';
import { DEFAULT_ACCOUNTS } from '@/lib/bella-os/seed';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('business:create');
    const body = (await req.json().catch(() => null)) as {
      name?: string;
      legalName?: string;
      industryPack?: 'retail' | 'coffee_qsr' | 'services';
      city?: string;
      gstin?: string;
      stateCode?: string;
    } | null;

    if (!body?.name?.trim()) {
      return NextResponse.json({ error: 'Business name is required' }, { status: 400 });
    }

    const db = await ensureBellaSchema();
    const now = new Date().toISOString();
    const id = `biz_${crypto.randomUUID().slice(0, 8)}`;
    const slug = body.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') + '-' + id.slice(-4);
    const locId = `loc_${crypto.randomUUID().slice(0, 8)}`;
    const pack = body.industryPack === 'coffee_qsr' || body.industryPack === 'services' ? body.industryPack : 'retail';

    const tx = await db.transaction('write');
    try {
      await tx.execute({
        sql: `INSERT INTO businesses (id, slug, name, industry_pack, legal_name, gstin, state_code, currency, fiscal_year_start_month, is_demo, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', 4, 0, ?)`,
        args: [
          id,
          slug,
          body.name.trim(),
          pack,
          body.legalName?.trim() || body.name.trim(),
          body.gstin?.trim() || null,
          body.stateCode?.trim() || '06',
          now,
        ],
      });
      await tx.execute({
        sql: `INSERT INTO locations (id, business_id, code, name, city, state_code, is_default, created_at)
              VALUES (?, ?, 'MAIN-01', ?, ?, ?, 1, ?)`,
        args: [locId, id, `${body.name.trim()} Flagship`, body.city?.trim() || 'Faridabad', body.stateCode?.trim() || '06', now],
      });
      await tx.execute({
        sql: `INSERT INTO memberships (id, user_id, business_id, default_location_id, role, is_active, created_at)
              VALUES (?, ?, ?, ?, 'owner', 1, ?)`,
        args: [`mem_${crypto.randomUUID()}`, session.userId, id, locId, now],
      });
      for (const account of DEFAULT_ACCOUNTS) {
        await tx.execute({
          sql: `INSERT INTO accounts (id, business_id, code, name, account_type, system_key, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
          args: [`acct_${id}_${account.systemKey}`, id, account.code, account.name, account.type, account.systemKey, now],
        });
      }
      await tx.execute({
        sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
              VALUES (?, ?, ?, 'business.created', 'business', ?, ?, ?)`,
        args: [`aud_${crypto.randomUUID()}`, id, session.userId, id, JSON.stringify({ name: body.name.trim(), industryPack: pack }), now],
      });
      await tx.commit();
    } finally {
      tx.close();
    }
    return NextResponse.json({ ok: true, businessId: id, slug, locationId: locId }, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
