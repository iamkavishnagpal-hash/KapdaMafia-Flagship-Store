import { checkoutConfig, uuid } from './checkout-server';
export function razorpayTestConfig() {
  const checkout = checkoutConfig();
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET, actor = process.env.COMMERCE_PAYMENT_ACTOR_ID;
  if (!checkout || process.env.COMMERCE_RAZORPAY_TEST_ENABLED !== 'true' ||
    !keyId || !/^rzp_test_[A-Za-z0-9]+$/.test(keyId) || !secret || !webhookSecret || !uuid(actor)) return null;
  return { ...checkout, keyId, secret, webhookSecret, actor };
}

export function razorpayConfig() {
  if (process.env.COMMERCE_PAYMENT_MODE && !['test', 'live'].includes(process.env.COMMERCE_PAYMENT_MODE)) return null;
  if (process.env.COMMERCE_PAYMENT_MODE !== 'live') {
    const test = razorpayTestConfig();
    return test ? { ...test, mode: 'test' as const } : null;
  }
  const checkout = checkoutConfig();
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET, actor = process.env.COMMERCE_PAYMENT_ACTOR_ID;
  let secureOrigin = false;
  try { secureOrigin = new URL(process.env.COMMERCE_PUBLIC_ORIGIN || '').protocol === 'https:'; } catch {}
  if (!checkout || !secureOrigin || process.env.COMMERCE_LIVE_PAYMENTS_APPROVED !== 'true' ||
    !keyId || !/^rzp_live_[A-Za-z0-9]+$/.test(keyId) || !secret || !webhookSecret || !uuid(actor)) return null;
  return { ...checkout, keyId, secret, webhookSecret, actor, mode: 'live' as const };
}
