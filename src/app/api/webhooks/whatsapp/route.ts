import { NextResponse } from 'next/server';
import { getInvoiceByIdOrNo, listProducts, logWhatsAppMessage } from '@/lib/os-db/repository';
import { verifyHmacSha256 } from '@/lib/os-db/security';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (mode === 'subscribe' && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (appSecret) {
    const sig = req.headers.get('x-hub-signature-256');
    if (!verifyHmacSha256(rawBody, sig, appSecret)) {
      return NextResponse.json({ error: 'Invalid WhatsApp signature.' }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === 'production') {
    // Require WHATSAPP_APP_SECRET in production to prevent spoofed webhook calls
    return NextResponse.json({ error: 'WhatsApp webhook secret not configured.' }, { status: 503 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
            messages?: Array<{ from?: string; text?: { body?: string } }>;
          };
        }>;
      }>;
    };

    const value = payload.entry?.[0]?.changes?.[0]?.value;
    const msg = value?.messages?.[0];
    if (!msg?.from || !msg?.text?.body) {
      return NextResponse.json({ ok: true });
    }

    const phone = msg.from;
    const name = value?.contacts?.[0]?.profile?.name || '';
    const text = msg.text.body.trim();
    const lower = text.toLowerCase();

    let intent = 'product_discovery';
    let reply = '';

    if (lower.includes('km/') || lower.includes('ord_') || lower.includes('track')) {
      intent = 'order_tracking';
      const tokenMatch = text.match(/(KM\/[^\s]+|ord_[a-z0-9]+)/i);
      if (tokenMatch) {
        const order = await getInvoiceByIdOrNo(tokenMatch[1]);
        reply = order
          ? `Order ${order.invoice_no}: Status is *${order.fulfillment_status.toUpperCase()}*. Total ₹${order.grand_total}.${order.tracking_no ? ` AWB: ${order.tracking_no} (${order.courier_name})` : ''}`
          : `We couldn't find order ${tokenMatch[1]}. Please check your Invoice ID.`;
      } else {
        reply = 'Please send your Invoice/Order ID (e.g. KM/26-27/0101) to track your order.';
      }
    } else {
      const products = await listProducts({ publishedOnly: true });
      const matches = products
        .filter((p) => p.name.toLowerCase().includes(lower) || p.category.toLowerCase().includes(lower))
        .slice(0, 3);
      if (matches.length > 0) {
        reply =
          'Available at Kapda Mafia:\n' +
          matches
            .map((m) => `• *${m.name}* — ₹${m.price} (MRP ₹${m.mrp}) · https://kapdamafia.vercel.app/products/${m.id}`)
            .join('\n');
      } else {
        reply =
          'Welcome to Kapda Mafia × Shoes Mafia (NIT-5 Faridabad)! Browse our live drop at https://kapdamafia.vercel.app/store/clothing or reply with a category (tees, hoodies, pants, shoes).';
      }
    }

    await logWhatsAppMessage({
      customer_phone: phone,
      customer_name: name,
      direction: 'inbound',
      message_text: text,
      intent,
      reply_text: reply,
      status: 'auto_replied',
    });

    return NextResponse.json({ ok: true, reply });
  } catch {
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }
}
