import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import {
  createInvoiceOrOrder,
  getProductById,
  listChannels,
  updateChannel,
} from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';
import type { OrderSource } from '@/lib/os-db/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(['owner', 'manager', 'cashier'], req);
  if ('response' in auth) return auth.response;

  const channels = await listChannels();
  // Mask webhook secrets for non-owners
  const safe = channels.map((c) => ({
    ...c,
    webhook_secret: auth.session.role === 'owner' ? c.webhook_secret : c.webhook_secret ? '••••••••' : '',
  }));
  return NextResponse.json({ channels: safe });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(['owner', 'manager'], req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      id: string;
      status?: 'connected' | 'disconnected';
      seller_id?: string;
      action?: 'sync' | 'record_order';
      order?: {
        source: OrderSource;
        customer_name: string;
        customer_phone?: string;
        product_id: string;
        size: string;
        qty: number;
      };
    };

    if (body.action === 'record_order' && body.order) {
      const prod = await getProductById(body.order.product_id);
      if (!prod) {
        return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      }
      const invoice = await createInvoiceOrOrder({
        source: body.order.source,
        doc_type: 'tax_invoice',
        customer_name: body.order.customer_name || `${body.order.source.toUpperCase()} Buyer`,
        customer_phone: body.order.customer_phone || '',
        lines: [
          {
            product_id: prod.id,
            sku: prod.sku,
            name: prod.name,
            size: body.order.size || 'M',
            hsn_code: prod.hsn_code,
            qty: Math.max(1, Number(body.order.qty) || 1),
            unit_price: prod.price,
            mrp: prod.mrp,
            gst_rate: prod.gst_rate,
          },
        ],
        payment_mode: 'upi',
        created_by: `${auth.session.email} (${body.order.source})`,
      });
      await updateChannel(body.order.source, { last_sync_at: new Date().toISOString() });
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'channel.order_synced',
        resource: 'os_invoices',
        resource_id: invoice.invoice_no,
        details: { source: body.order.source, total: invoice.grand_total },
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ invoice });
    }

    const updated = await updateChannel(body.id, {
      status: body.status,
      seller_id: body.seller_id,
      last_sync_at: new Date().toISOString(),
    });
    if (!updated) {
      return NextResponse.json({ error: 'Channel not found.' }, { status: 404 });
    }
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: body.action === 'sync' ? 'channel.inventory_sync' : 'channel.update',
      resource: 'os_channels',
      resource_id: updated.id,
      details: { status: updated.status, seller_id: updated.seller_id },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ channel: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Channel update failed' },
      { status: 500 }
    );
  }
}
