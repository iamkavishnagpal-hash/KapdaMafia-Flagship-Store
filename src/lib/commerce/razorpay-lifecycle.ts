import { checkoutConfig, uuid } from './checkout-server';
export function razorpayTestConfig() {
  const checkout = checkoutConfig();
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET, actor = process.env.COMMERCE_PAYMENT_ACTOR_ID;
  if (!checkout || process.env.COMMERCE_RAZORPAY_TEST_ENABLED !== 'true' ||
    !keyId || !/^rzp_test_[A-Za-z0-9]+$/.test(keyId) || !secret || !webhookSecret || !uuid(actor)) return null;
  return { ...checkout, keyId, secret, webhookSecret, actor };
}
