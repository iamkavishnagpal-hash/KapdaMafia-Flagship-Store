type PaymentResult = { razorpay_payment_id: string; razorpay_signature: string };
type CheckoutInstance = { open(): void; on(event: string, callback: () => void): void };
type CheckoutConstructor = new (options: Record<string, unknown>) => CheckoutInstance;
type RazorpayWindow = Window & { Razorpay?: CheckoutConstructor };
let loading: Promise<CheckoutConstructor> | null = null;

function loadCheckout(): Promise<CheckoutConstructor> {
  const w = window as RazorpayWindow;
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  if (loading) return loading;
  loading = new Promise<CheckoutConstructor>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    const timer = window.setTimeout(() => { script.remove(); reject(Error('Checkout script unavailable')); }, 12000);
    script.onload = () => { clearTimeout(timer); if (w.Razorpay) resolve(w.Razorpay); else reject(Error('Checkout unavailable')); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(Error('Checkout unavailable')); };
    document.head.appendChild(script);
  }).catch(error => { loading = null; throw error; });
  return loading;
}

export async function openRazorpayCheckout(keyId: string, orderId: string, amount: number, mode: 'test' | 'live'): Promise<PaymentResult | null> {
  const validKey = mode === 'test' ? /^rzp_test_[A-Za-z0-9]+$/.test(keyId) : mode === 'live' && /^rzp_live_[A-Za-z0-9]+$/.test(keyId);
  if (!validKey || !/^order_[A-Za-z0-9]+$/.test(orderId) || !Number.isSafeInteger(amount) || amount < 1) throw Error('Invalid payment session');
  const Checkout = await loadCheckout();
  return new Promise(resolve => {
    const instance = new Checkout({ key: keyId, order_id: orderId, amount, currency: 'INR', name: 'KAPDA MAFIA',
      handler: (result: PaymentResult) => resolve(result), modal: { ondismiss: () => resolve(null) } });
    instance.on('payment.failed', () => resolve(null));
    instance.open();
  });
}

export function openRazorpayTestCheckout(keyId: string, orderId: string, amount: number) {
  return openRazorpayCheckout(keyId, orderId, amount, 'test');
}
