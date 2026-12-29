import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import { listMigrationBatches, recordMigrationBatch } from '@/lib/os-db/erp-repository';
import {
  createExpense,
  createInvoiceOrOrder,
  upsertParty,
  upsertProduct,
} from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requirePermission('migration.manage', req);
  if ('response' in auth) return auth.response;
  const batches = await listMigrationBatches();
  return NextResponse.json({ batches });
}

export async function POST(req: Request) {
  const auth = await requirePermission('migration.manage', req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      source_system: 'mybillbook' | 'vyapar' | 'excel' | 'csv';
      import_type: 'products' | 'parties' | 'invoices' | 'expenses';
      file_name: string;
      rows: Array<Record<string, unknown>>;
      reconciliation?: Record<string, unknown>;
    };

    if (!Array.isArray(body.rows) || body.rows.length === 0) {
      return NextResponse.json({ error: 'No rows provided for migration.' }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;
    let failed = 0;
    const errors: Array<{ row: number; reason: string }> = [];

    for (let i = 0; i < body.rows.length; i++) {
      const r = body.rows[i];
      try {
        if (body.import_type === 'products') {
          const name = String(r.name || '').trim();
          if (!name) {
            skipped++;
            continue;
          }
          await upsertProduct({
            name,
            sku: r.sku ? String(r.sku) : undefined,
            barcode: r.barcode ? String(r.barcode) : undefined,
            world: r.world === 'shoes' ? 'shoes' : 'clothing',
            category: String(r.category || 'tees'),
            price: Number(r.price || 0),
            mrp: Number(r.mrp || r.price || 0),
            cost_price: Number(r.cost_price || 0),
            hsn_code: String(r.hsn_code || '6109'),
            gst_rate: Number(r.gst_rate ?? 5),
            stock: (r.stock as Record<string, number>) || { M: Number(r.qty || 0) },
            status: 'published',
          });
          imported++;
        } else if (body.import_type === 'parties') {
          const name = String(r.name || '').trim();
          if (!name) {
            skipped++;
            continue;
          }
          await upsertParty({
            name,
            phone: String(r.phone || ''),
            gstin: String(r.gstin || ''),
            type: r.type === 'supplier' ? 'supplier' : 'customer',
            billing_address: String(r.billing_address || ''),
            opening_balance: Number(r.opening_balance || 0),
          });
          imported++;
        } else if (body.import_type === 'expenses') {
          const title = String(r.title || '').trim();
          const amount = Number(r.amount || 0);
          if (!title || amount <= 0) {
            skipped++;
            continue;
          }
          await createExpense({
            category: String(r.category || 'General'),
            title,
            amount,
            payment_mode: 'cash',
            party_name: String(r.party_name || ''),
            notes: `Migrated from ${body.source_system}`,
            expense_date: String(r.expense_date || new Date().toISOString().slice(0, 10)),
          });
          imported++;
        } else if (body.import_type === 'invoices') {
          const cust = String(r.customer_name || 'Migrated Customer').trim();
          const amt = Number(r.grand_total || r.amount || 0);
          if (amt <= 0) {
            skipped++;
            continue;
          }
          await createInvoiceOrOrder({
            source: 'pos',
            doc_type: 'tax_invoice',
            customer_name: cust,
            customer_phone: String(r.customer_phone || ''),
            lines: [
              {
                product_id: 'obsidian-oversized-tee',
                sku: String(r.sku || 'MIG-ITEM'),
                name: String(r.item_name || `Migrated Bill (${r.invoice_no || i + 1})`),
                size: 'M',
                hsn_code: '6109',
                qty: 1,
                unit_price: amt,
                mrp: amt,
                gst_rate: Number(r.gst_rate ?? 5),
              },
            ],
            payment_mode: 'cash',
            notes: `Historical ${body.source_system} Ref: ${r.invoice_no || ''}`,
            created_by: `migration:${body.source_system}`,
          });
          imported++;
        }
      } catch (err) {
        failed++;
        errors.push({ row: i + 1, reason: err instanceof Error ? err.message : 'Row error' });
      }
    }

    const batch = await recordMigrationBatch({
      source_system: body.source_system,
      import_type: body.import_type,
      file_name: body.file_name || 'upload.xlsx',
      total_rows: body.rows.length,
      imported_rows: imported,
      skipped_rows: skipped,
      failed_rows: failed,
      reconciliation: { ...(body.reconciliation || {}), errors: errors.slice(0, 20) },
      status: 'completed',
      approved_by: auth.session.email,
    });

    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'migration.batch_import',
      resource: 'os_migration_batches',
      resource_id: batch.batch_no,
      details: { source: body.source_system, type: body.import_type, imported, skipped, failed },
      ip_address: getClientIp(req),
    });

    return NextResponse.json({ batch, errors });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Migration failed' },
      { status: 500 }
    );
  }
}
