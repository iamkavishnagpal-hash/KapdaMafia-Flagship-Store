import { NextResponse } from 'next/server';
import { createInvoiceOrOrder, getProductById } from '@/lib/os-db/repository';
import { checkRateLimit, getClientIp } from '@/lib/os-db/security';
import type { BillLineInput } from '@/lib/os-db/gst';

export async function POST(req: Request) {
  const rl = checkRateLimit(`checkout:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many checkout attempts. Please wait ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  try {
    const body = (await req.json()) as {
      customer_name: string;
      customer_phone: string;
      customer_email?: string;
      shipping_address?: {
        line1?: string;
        city?: string;
        state?: string;
        pincode?: string;
      };
      payment_mode?: 'cod' | 'upi';
      items: Array<{ id: string; size: string; quantity: number }>;
    };

    if (!body.customer_name || !body.customer_phone || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: 'Name, phone, and at least one item are required.' }, { status: 400 });
    }

    const lines: BillLineInput[] = [];
    for (const item of body.items) {
      const prod = await getProductById(item.id);
      if (!prod || prod.status !== 'published') continue;
      lines.push({
        product_id: prod.id,
        sku: prod.sku,
        name: prod.name,
        size: item.size || 'M',
        hsn_code: prod.hsn_code,
        qty: Math.max(1, Number(item.quantity) || 1),
        unit_price: prod.price,
        mrp: prod.mrp,
        gst_rate: prod.gst_rate,
      });
    }

    if (lines.length === 0) {
      return NextResponse.json({ error: 'No valid published items in bag.' }, { status: 400 });
    }

    const state = (body.shipping_address?.state || '').trim().toLowerCase();
    const isInterstate = Boolean(state && !state.includes('haryana'));

    const order = await createInvoiceOrOrder({
      source: 'online',
      doc_type: 'tax_invoice',
      customer_name: body.customer_name.trim(),
      customer_phone: body.customer_phone.trim(),
      place_of_supply: body.shipping_address?.state || 'Haryana',
      is_interstate: isInterstate,
      shipping_address: {
        name: body.customer_name.trim(),
        phone: body.customer_phone.trim(),
        ...body.shipping_address,
      },
      lines,
      payment_mode: body.payment_mode === 'upi' ? 'upi' : 'cod',
      paid_amount: 0,
      created_by: 'storefront_checkout',
    });

    return NextResponse.json({
      order: {
        id: order.id,
        invoice_no: order.invoice_no,
        grand_total: order.grand_total,
        fulfillment_status: order.fulfillment_status,
        payment_status: order.payment_status,
        created_at: order.created_at,
        items: order.items,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout failed' },
      { status: 500 }
    );
  }
}
