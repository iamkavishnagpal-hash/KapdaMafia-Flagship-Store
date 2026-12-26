import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, writeAuditEvent } from '@/lib/bella-os/auth';
import { ensureBellaSchema } from '@/lib/bella-os/db';
import { listCatalog } from '@/lib/bella-os/engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission('catalog:read');
    const q = req.nextUrl.searchParams.get('q') ?? undefined;
    const items = await listCatalog(session, q);
    return NextResponse.json({
      businessId: session.activeBusinessId,
      locationId: session.activeLocationId,
      items,
    });
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('catalog:write');
    const body = (await req.json().catch(() => null)) as {
      brandLabel?: string;
      category?: string;
      name?: string;
      hsnSac?: string;
      gstRateBps?: number;
      taxMode?: 'INCLUSIVE' | 'EXCLUSIVE';
      sku?: string;
      barcode?: string;
      label?: string;
      unitPricePaise?: number;
      unitCostPaise?: number;
      openingQty?: number;
    } | null;

    if (!body?.name?.trim() || !body?.sku?.trim() || !Number.isSafeInteger(body.unitPricePaise) || !Number.isSafeInteger(body.unitCostPaise)) {
      return NextResponse.json({ error: 'name, sku, unitPricePaise and unitCostPaise are required' }, { status: 400 });
    }

    const db = await ensureBellaSchema();
    const tx = await db.transaction('write');
    const now = new Date().toISOString();
    const itemId = `itm_${crypto.randomUUID()}`;
    const variantId = `var_${crypto.randomUUID()}`;
    const openingQty = Number.isSafeInteger(body.openingQty) && (body.openingQty ?? 0) > 0 ? body.openingQty! : 0;

    try {
      await tx.execute({
        sql: `INSERT INTO items (id, business_id, brand_label, category, name, hsn_sac, unit, gst_rate_bps, tax_mode, is_active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 'PCS', ?, ?, 1, ?)`,
        args: [
          itemId,
          session.activeBusinessId,
          body.brandLabel?.trim() || 'Core',
          body.category?.trim() || 'General',
          body.name.trim(),
          body.hsnSac?.trim() || '6109',
          body.gstRateBps ?? 1200,
          body.taxMode === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE',
          now,
        ],
      });
      await tx.execute({
        sql: `INSERT INTO variants (id, business_id, item_id, sku, barcode, label, unit_price_paise, unit_cost_paise, reorder_point, is_active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 4, 1, ?)`,
        args: [
          variantId,
          session.activeBusinessId,
          itemId,
          body.sku.trim().toUpperCase(),
          body.barcode?.trim() || null,
          body.label?.trim() || 'Standard',
          body.unitPricePaise!,
          body.unitCostPaise!,
          now,
        ],
      });
      await tx.execute({
        sql: `INSERT INTO stock_balances (business_id, location_id, variant_id, on_hand_qty, reserved_qty, updated_at)
              VALUES (?, ?, ?, ?, 0, ?)`,
        args: [session.activeBusinessId, session.activeLocationId, variantId, openingQty, now],
      });
      if (openingQty > 0) {
        const movId = `mov_${crypto.randomUUID()}`;
        await tx.execute({
          sql: `INSERT INTO stock_movements (id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise, reference_type, reference_id, reason, actor_user_id, created_at)
                VALUES (?, ?, ?, ?, 'OPENING', ?, ?, 'CATALOG_CREATE', ?, 'Opening stock on create', ?, ?)`,
          args: [movId, session.activeBusinessId, session.activeLocationId, variantId, openingQty, body.unitCostPaise!, itemId, session.userId, now],
        });
        const openVal = openingQty * body.unitCostPaise!;
        if (openVal > 0) {
          const acctRes = await tx.execute({
            sql: 'SELECT id, system_key FROM accounts WHERE business_id = ? AND system_key IN (?, ?)',
            args: [session.activeBusinessId, 'INVENTORY', 'OPENING_EQUITY'],
          });
          const map = new Map(acctRes.rows.map((r) => [String(r.system_key), String(r.id)]));
          const jId = `jrn_${crypto.randomUUID()}`;
          await tx.execute({
            sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
                  VALUES (?, ?, ?, 'OPENING_STOCK', ?, ?, ?, ?, ?, ?)`,
            args: [jId, session.activeBusinessId, now.slice(0, 10), movId, `Opening stock ${body.sku!.trim().toUpperCase()}`, openVal, openVal, session.userId, now],
          });
          await tx.execute({
            sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
                  VALUES (?, ?, ?, ?, ?, 0, 'Opening inventory'), (?, ?, ?, ?, 0, ?, 'Opening equity')`,
            args: [
              `jl_${crypto.randomUUID()}`, jId, session.activeBusinessId, map.get('INVENTORY')!, openVal,
              `jl_${crypto.randomUUID()}`, jId, session.activeBusinessId, map.get('OPENING_EQUITY')!, openVal,
            ],
          });
        }
      }
      await tx.commit();
      await writeAuditEvent({
        businessId: session.activeBusinessId,
        actorUserId: session.userId,
        action: 'catalog.created',
        targetType: 'variant',
        targetId: variantId,
        detail: { sku: body.sku.trim().toUpperCase(), openingQty },
      });
      return NextResponse.json({ ok: true, itemId, variantId }, { status: 201 });
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (err) {
    return handleBellaApiError(err);
  }
}
