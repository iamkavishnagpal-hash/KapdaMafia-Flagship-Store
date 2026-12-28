import { requestPermit, permitFailure } from '@/lib/commerce/request-permit';
import { shippingForPin } from '@/lib/commerce/shipping-coverage';
import { NextResponse } from 'next/server';
import { checkoutConfig, hash, readBody, rpc, sameOrigin } from '@/lib/commerce/checkout-server';
import { parseCheckoutInput } from '@/lib/commerce/checkout-input';
import { razorpayConfig } from '@/lib/commerce/razorpay-lifecycle';
import { customerAuthConfig } from '@/lib/commerce/customer-auth';
import { orderNoticeEnabled, prepareOrderNotice } from '@/lib/commerce/order-notice';
export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function GET() {
  const config = checkoutConfig();
  const payment = razorpayConfig();
  return reply(config ? { enabled: true, accountEnabled: !!customerAuthConfig(), notificationsEnabled: orderNoticeEnabled(), shippingPaise: config.shipping,
    methods: payment ? ['cod', payment.mode === 'live' ? 'razorpay-live' : 'razorpay-test'] : ['cod'] } : { enabled: false });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const config = checkoutConfig();
  if (!config) return reply({ error: 'Checkout unavailable' }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  const input = parseCheckoutInput(body);
  if (!input) return reply({ error: 'Invalid request' }, 400);
  const permit = await requestPermit('checkout', input.key);
  if (permit !== 'allow') return permitFailure(permit);
  const notice = prepareOrderNotice(body);
  if (!notice.ok) return reply({ error: 'Order email unavailable or invalid' }, notice.status);
  const { items, address } = input;
  const shipping = shippingForPin(config.serviceablePins, config.shipping, address.pincode);
  if (shipping === null) return reply({ error: 'PIN_NOT_SERVICEABLE' }, 422);
  const requestHash = hash(JSON.stringify({ items, address, location: config.location, shipping, expected: input.expectedPaise,
    ...('fingerprint' in notice ? { notice: notice.fingerprint } : {}) }));
  const result = await rpc('ciphertext' in notice ? 'commerce_checkout_notice_cod_v1' : 'commerce_checkout_cod_v1', {
    p_key: input.key, p_request_hash: requestHash, p_tracking_hash: hash(input.trackingToken),
    p_location: config.location, p_items: items, p_address: address, p_shipping: shipping,
    p_minutes: config.minutes, p_expected: input.expectedPaise, ...('ciphertext' in notice ? { p_cipher: notice.ciphertext } : {})
  });
  if (!result.ok) {
    if (/STOCK_UNAVAILABLE|PRICE_CHANGED|IDEMPOTENCY_CONFLICT/.test(result.error))
      return reply({ error: result.error.match(/STOCK_UNAVAILABLE|PRICE_CHANGED|IDEMPOTENCY_CONFLICT/)?.[0] }, 409);
    return reply({ error: 'Checkout unavailable' }, 503);
  }
  return reply({ data: result.data }, 201);
}
