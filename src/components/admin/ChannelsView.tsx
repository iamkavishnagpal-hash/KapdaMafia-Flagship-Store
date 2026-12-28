'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, Plus, CheckCircle2, Globe, ShoppingCart } from 'lucide-react';
import type { OrderSource, OsChannel, OsProduct } from '@/lib/os-db/types';

export default function ChannelsView({
  products,
  onRefresh,
}: {
  products: OsProduct[];
  onRefresh: () => Promise<void>;
}) {
  const [channels, setChannels] = useState<OsChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [orderModal, setOrderModal] = useState<OrderSource | null>(null);
  const [orderForm, setOrderForm] = useState({
    customer_name: '',
    customer_phone: '',
    product_id: products[0]?.id || '',
    size: 'M',
    qty: 1,
  });

  async function loadChannels() {
    setLoading(true);
    const res = await fetch('/api/admin/channels', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setChannels(data.channels || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadChannels();
  }, []);

  async function syncChannel(ch: OsChannel) {
    setMsg('');
    const res = await fetch('/api/admin/channels', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: ch.id, action: 'sync' }),
    });
    if (res.ok) {
      setMsg(`Inventory & price feed synced to ${ch.name}.`);
      await loadChannels();
    }
  }

  async function toggleStatus(ch: OsChannel) {
    const next = ch.status === 'connected' ? 'disconnected' : 'connected';
    await fetch('/api/admin/channels', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: ch.id, status: next }),
    });
    await loadChannels();
  }

  async function submitMarketplaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!orderModal) return;
    const res = await fetch('/api/admin/channels', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: orderModal,
        action: 'record_order',
        order: { source: orderModal, ...orderForm },
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Order ${data.invoice.invoice_no} recorded from ${orderModal.toUpperCase()} & central stock updated.`);
      setOrderModal(null);
      await onRefresh();
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Omnichannel Integrations & Sync</h2>
        <p className="text-xs text-[#a1a1aa]">
          Manage Store POS, Website, Amazon, Flipkart, Meesho & WhatsApp from one central inventory engine.
        </p>
      </div>

      {msg && (
        <div className="text-xs bg-emerald-950/50 border border-emerald-800 text-emerald-300 px-3.5 py-2">
          {msg}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#a1a1aa]">Loading channels…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {channels.map((ch) => (
            <div key={ch.id} className="bg-[#111114] border border-[#232329] p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#dc2626]" />
                    <h3 className="text-sm font-bold text-white">{ch.name}</h3>
                  </div>
                  <p className="text-[11px] text-[#71717a] mt-0.5">
                    ID: {ch.seller_id || '—'} · Last Sync:{' '}
                    {ch.last_sync_at ? new Date(ch.last_sync_at).toLocaleString('en-IN') : 'Never'}
                  </p>
                </div>
                <button
                  onClick={() => toggleStatus(ch)}
                  className={`px-2 py-1 text-[10px] font-bold uppercase border cursor-pointer flex items-center gap-1 ${
                    ch.status === 'connected'
                      ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" /> {ch.status}
                </button>
              </div>

              {['amazon', 'flipkart', 'meesho'].includes(ch.type) && (
                <div className="bg-[#09090b] border border-[#1e1e24] p-2.5 text-[10px] space-y-1">
                  <div className="text-[#a1a1aa]">
                    Inbound Webhook: <code className="text-white">/api/webhooks/channels/{ch.type}</code>
                  </div>
                  {ch.webhook_secret && (
                    <div className="text-[#a1a1aa]">
                      HMAC Secret: <code className="text-amber-300">{ch.webhook_secret}</code>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => syncChannel(ch)}
                  className="px-3 py-1.5 bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Sync Stock
                </button>
                {['amazon', 'flipkart', 'meesho', 'whatsapp'].includes(ch.type) && (
                  <button
                    onClick={() => setOrderModal(ch.type as OrderSource)}
                    className="px-3 py-1.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Log {ch.type.toUpperCase()} Order
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {orderModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={submitMarketplaceOrder} className="w-full max-w-md bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[#dc2626]" />
              Record {orderModal.toUpperCase()} Order (Deducts Central Stock)
            </h3>
            <input
              required
              placeholder="Customer Name *"
              value={orderForm.customer_name}
              onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="Customer Phone"
              value={orderForm.customer_phone}
              onChange={(e) => setOrderForm({ ...orderForm, customer_phone: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <select
              value={orderForm.product_id}
              onChange={(e) => setOrderForm({ ...orderForm, product_id: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.price})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={orderForm.size}
                onChange={(e) => setOrderForm({ ...orderForm, size: e.target.value })}
                placeholder="Size (M)"
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
              <input
                type="number"
                min={1}
                value={orderForm.qty}
                onChange={(e) => setOrderForm({ ...orderForm, qty: Number(e.target.value) })}
                placeholder="Qty"
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOrderModal(null)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save & Sync Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
