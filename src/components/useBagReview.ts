'use client';
import { useEffect, useState } from 'react';
import type { CartItem } from '@/context/CartContext';
import type { Product } from '@/types/ecommerce';
import { reviewBag } from '@/lib/commerce/bag-review';

export function useBagReview(items: CartItem[], enabled = true) {
  const key = !enabled || items.length > 50 ? '' : [...new Set(items.map(item => item.productId))].sort().join(',');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; products: Product[]; failed: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split(',');
    const batches = Array.from({ length: Math.ceil(ids.length / 8) }, (_, i) => ids.slice(i * 8, i * 8 + 8));
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000);
    void Promise.all(batches.map(async batch => {
      const response = await fetch('/api/commerce/catalog-items?ids=' + encodeURIComponent(batch.join(',')),
        { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw Error('Unavailable');
      const data = await response.json();
      if (!Array.isArray(data.products)) throw Error('Invalid catalogue');
      return data.products as Product[];
    })).then(groups => { if (!controller.signal.aborted) setResult({ key, products: groups.flat(), failed: false }); })
      .catch(() => { if (!controller.signal.aborted || controller.signal.reason === 'timeout')
        setResult({ key, products: [], failed: true }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [key, attempt]);
  const current = result?.key === key ? result : null;
  return { status: !key ? 'ready' : !current ? 'loading' : current.failed ? 'failed' : 'ready',
    products: current?.products || [], review: reviewBag(items, current?.products || []),
    retry: () => { setResult(null); setAttempt(n => n + 1); } };
}
