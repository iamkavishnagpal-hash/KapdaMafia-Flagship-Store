import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import {
  closePosShift,
  createPurchaseOrder,
  createStockTransfer,
  listAccounts,
  listJournalEntries,
  listPosShifts,
  listPurchaseOrders,
  listStockTransfers,
  listWarehouses,
  openPosShift,
  postJournalEntry,
  receivePurchaseOrderGRN,
} from '@/lib/os-db/erp-repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requirePermission('dashboard.view', req);
  if ('response' in auth) return auth.response;

  const [warehouses, transfers, purchaseOrders, accounts, journals, shifts] = await Promise.all([
    listWarehouses(),
    listStockTransfers(),
    listPurchaseOrders(),
    listAccounts(),
    listJournalEntries(),
    listPosShifts(),
  ]);

  return NextResponse.json({ warehouses, transfers, purchaseOrders, accounts, journals, shifts });
}

export async function POST(req: Request) {
  const body = (await req.json()) as { kind?: string; [k: string]: unknown };
  const kind = body.kind || '';

  if (kind === 'stock_transfer') {
    const auth = await requirePermission('inventory.adjust', req);
    if ('response' in auth) return auth.response;
    const transfer = await createStockTransfer({
      from_warehouse_id: String(body.from_warehouse_id || 'wh_godown'),
      to_warehouse_id: String(body.to_warehouse_id || 'wh_nit5'),
      items: (body.items as never[]) || [],
      notes: String(body.notes || ''),
      created_by: auth.session.email,
    });
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'inventory.stock_transfer',
      resource: 'os_stock_transfers',
      resource_id: transfer.transfer_no,
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ transfer });
  }

  if (kind === 'purchase_order') {
    const auth = await requirePermission('inventory.adjust', req);
    if ('response' in auth) return auth.response;
    const po = await createPurchaseOrder({
      supplier_id: body.supplier_id ? String(body.supplier_id) : null,
      supplier_name: String(body.supplier_name || 'Supplier'),
      supplier_gstin: String(body.supplier_gstin || ''),
      items: (body.items as never[]) || [],
      notes: String(body.notes || ''),
      created_by: auth.session.email,
    });
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'procurement.po_create',
      resource: 'os_purchase_orders',
      resource_id: po.po_no,
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ po });
  }

  if (kind === 'receive_grn') {
    const auth = await requirePermission('inventory.adjust', req);
    if ('response' in auth) return auth.response;
    const po = await receivePurchaseOrderGRN(String(body.po_id || ''), auth.session.email);
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'procurement.grn_receive',
      resource: 'os_purchase_orders',
      resource_id: po?.grn_no || String(body.po_id),
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ po });
  }

  if (kind === 'journal_entry') {
    const auth = await requirePermission('accounting.manage', req);
    if ('response' in auth) return auth.response;
    try {
      const entry = await postJournalEntry({
        entry_date: body.entry_date ? String(body.entry_date) : undefined,
        narration: String(body.narration || 'Manual Journal Entry'),
        lines: (body.lines as never[]) || [],
        created_by: auth.session.email,
      });
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'accounting.journal_post',
        resource: 'os_journal_entries',
        resource_id: entry.entry_no,
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ entry });
    } catch (err) {
      return NextResponse.json({ error: err instanceof Error ? err.message : 'Journal error' }, { status: 400 });
    }
  }

  if (kind === 'open_shift') {
    const auth = await requirePermission('pos.access', req);
    if ('response' in auth) return auth.response;
    const shift = await openPosShift(auth.session.email, Number(body.opening_cash || 0));
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'pos.shift_open',
      resource: 'os_pos_shifts',
      resource_id: shift.shift_no,
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ shift });
  }

  if (kind === 'close_shift') {
    const auth = await requirePermission('pos.access', req);
    if ('response' in auth) return auth.response;
    const shift = await closePosShift(String(body.shift_id || ''), Number(body.counted_cash || 0));
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'pos.shift_close',
      resource: 'os_pos_shifts',
      resource_id: shift?.shift_no || String(body.shift_id),
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ shift });
  }

  return NextResponse.json({ error: 'Unknown ERP action kind.' }, { status: 400 });
}
