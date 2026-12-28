import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import { listWhatsAppMessages, logWhatsAppMessage } from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(['owner', 'manager', 'cashier'], req);
  if ('response' in auth) return auth.response;

  const messages = await listWhatsAppMessages(80);
  return NextResponse.json({ messages });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(['owner', 'manager', 'cashier'], req);
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      customer_phone: string;
      customer_name?: string;
      message_text: string;
    };
    if (!body.customer_phone || !body.message_text) {
      return NextResponse.json({ error: 'Customer phone and message are required.' }, { status: 400 });
    }

    let deliveryStatus = 'logged';
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const cleanPhone = body.customer_phone.replace(/\D/g, '');
    const toPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    if (phoneId && token && toPhone) {
      const waRes = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toPhone,
          type: 'text',
          text: { body: body.message_text },
        }),
      });
      deliveryStatus = waRes.ok ? 'sent_cloud_api' : 'cloud_api_error';
    }

    const msg = await logWhatsAppMessage({
      customer_phone: body.customer_phone,
      customer_name: body.customer_name || '',
      direction: 'outbound',
      message_text: body.message_text,
      intent: 'staff_reply',
      status: deliveryStatus,
    });

    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'whatsapp.send',
      resource: 'os_whatsapp_messages',
      resource_id: msg.id,
      details: { to: body.customer_phone, status: deliveryStatus },
      ip_address: getClientIp(req),
    });

    return NextResponse.json({ message: msg, deliveryStatus });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send WhatsApp message' },
      { status: 500 }
    );
  }
}
