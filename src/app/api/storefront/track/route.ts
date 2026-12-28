import { NextResponse } from 'next/server';
import { getInvoiceByIdOrNo } from '@/lib/os-db/repository';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('orderId') || '').trim();
  if (!q) {
    return NextResponse.json({ error: 'Order ID or Invoice No is required.' }, { status: 400 });
  }
  const order = await getInvoiceByIdOrNo(q);
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }
  return NextResponse.json({
    order: {
      id: order.id,
      invoice_no: order.invoice_no,
      customer_name: order.customer_name,
      fulfillment_status: order.fulfillment_status,
      payment_status: order.payment_status,
      payment_mode: order.payment_mode,
      courier_name: order.courier_name,
      tracking_no: order.tracking_no,
      grand_total: order.grand_total,
      items: order.items,
      shipping_address: order.shipping_address,
      created_at: order.created_at,
      updated_at: order.updated_at,
    },
  });
}
