import { NextResponse } from 'next/server';
import { logAudit } from '@/lib/os-db/audit';
import {
  createInvoiceOrOrder,
  getProductById,
  listChannels,
  updateChannel,
} from '@/lib/os-db/repository';
import { getClientIp, verifyHmacSha256 } from '@/lib/os-db/security';
import type { OrderSource } from '@/lib/os-db/types';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ channel: string }> }
) {
  const { channel } = await params;
  const chKey = channel.toLowerCase();
  if (!['amazon', 'flipkart', 'meesho'].includes(chKey)) {
    return NextResponse.json({ error: 'Unsupported channel.' }, { status: 400 });
  }

  const rawBody = await req.text();
  const sig = req.headers.get('x-km-webhook-signature');
  const channels = await listChannels();
  const ch = channels.find((c) => c.type === chKey);

  if (!ch || !ch.webhook_secret || !verifyHmacSha256(rawBody, sig, ch.webhook_secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  try {
    const body = JSON.parse(rawBody) as {
      external_order_id?: string;
      customer_name: string;
      customer_phone?: string;
      items: Array<{ product_id: string; size: string; qty: number }>;
    };

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: 'Order items are required.' }, { status: 400 });
    }

    const lines = [];
    for (const item of body.items) {
      const prod = await getProductById(item.product_id);
      if (!prod) continue;
      lines.push({
        product_id: prod.id,
        sku: prod.sku,
        name: prod.name,
        size: item.size || 'M',
        hsn_code: prod.hsn_code,
        qty: Math.max(1, Number(item.qty) || 1),
        unit_price: prod.price,
        mrp: prod.mrp,
        gst_rate: prod.gst_rate,
      });
    }

    if (lines.length === 0) {
      return NextResponse.json({ error: 'No matching SKUs found in central catalog.' }, { status: 400 });
    }

    const invoice = await createInvoiceOrOrder({
      source: chKey as OrderSource,
      doc_type: 'tax_invoice',
      customer_name: body.customer_name || `${chKey.toUpperCase()} Customer`,
      customer_phone: body.customer_phone || '',
      lines,
      payment_mode: 'upi',
      notes: body.external_order_id ? `Marketplace Order: ${body.external_order_id}` : '',
      created_by: `webhook:${chKey}`,
    });

    await updateChannel(ch.id, { last_sync_at: new Date().toISOString() });
    await logAudit({
      actor_email: `webhook@${chKey}`,
      actor_role: 'system',
      action: 'webhook.order_received',
      resource: 'os_invoices',
      resource_id: invoice.invoice_no,
      details: { channel: chKey, external_order_id: body.external_order_id },
      ip_address: getClientIp(req),
    });

    return NextResponse.json({ ok: true, invoice_no: invoice.invoice_no, grand_total: invoice.grand_total });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
