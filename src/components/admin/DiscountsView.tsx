'use client';

import { useState } from 'react';
import { Tag, Gift, ShoppingBag, Plus, MessageCircle } from 'lucide-react';
import type { OsAbandonedCheckout, OsDiscount, OsGiftCard } from '@/lib/os-db/types';

export default function DiscountsView({
  discounts,
  giftCards,
  abandonedCheckouts,
  onRefresh,
}: {
  discounts: OsDiscount[];
  giftCards: OsGiftCard[];
  abandonedCheckouts: OsAbandonedCheckout[];
  onRefresh: () => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'discounts' | 'gift_cards' | 'abandoned'>('discounts');
  const [discOpen, setDiscOpen] = useState(false);
  const [gcOpen, setGcOpen] = useState(false);

  const [discForm, setDiscForm] = useState({
    code: '',
    title: '',
    type: 'percentage' as OsDiscount['type'],
    value: 10,
    min_order_amount: 999,
    usage_limit: 0,
    active: true,
  });

  const [gcForm, setGcForm] = useState({
    initial_balance: 1000,
    customer_name: '',
    customer_phone: '',
  });

  async function saveDiscount(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discForm),
    });
    setDiscOpen(false);
    setDiscForm({ code: '', title: '', type: 'percentage', value: 10, min_order_amount: 999, usage_limit: 0, active: true });
    await onRefresh();
  }

  async function toggleDiscount(d: OsDiscount) {
    await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...d, active: !d.active }),
    });
    await onRefresh();
  }

  async function issueGiftCard(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'gift_card', ...gcForm }),
    });
    setGcOpen(false);
    setGcForm({ initial_balance: 1000, customer_name: '', customer_phone: '' });
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Discounts, Gift Cards & Abandoned Checkouts</h2>
          <p className="text-xs text-[#a1a1aa]">
            Shopify-style promo codes (live at storefront checkout), digital gift cards & cart recovery.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setDiscOpen(true)}
            className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Create Discount
          </button>
          <button
            onClick={() => setGcOpen(true)}
            className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 cursor-pointer"
          >
            <Gift className="h-3.5 w-3.5" /> Issue Gift Card
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-[#232329]">
        {[
          ['discounts', `Discount Codes (${discounts.length})`, Tag],
          ['gift_cards', `Gift Cards (${giftCards.length})`, Gift],
          ['abandoned', `Abandoned Checkouts (${abandonedCheckouts.length})`, ShoppingBag],
        ].map(([k, lbl]) => (
          <button
            key={String(k)}
            onClick={() => setSubTab(k as typeof subTab)}
            className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
              subTab === k ? 'border-[#dc2626] text-white' : 'border-transparent text-[#a1a1aa]'
            }`}
          >
            {lbl as string}
          </button>
        ))}
      </div>

      {subTab === 'discounts' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Title</th>
                <th className="p-3">Offer</th>
                <th className="p-3 text-right">Min Order</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {discounts.map((d) => (
                <tr key={d.id}>
                  <td className="p-3 font-mono font-bold text-white">{d.code}</td>
                  <td className="p-3 text-[#d4d4d8]">{d.title}</td>
                  <td className="p-3 text-emerald-400 font-semibold">
                    {d.type === 'percentage' ? `${d.value}% OFF` : d.type === 'fixed_amount' ? `₹${d.value} OFF` : 'FREE SHIPPING'}
                  </td>
                  <td className="p-3 text-right tabular-nums">₹{d.min_order_amount}</td>
                  <td className="p-3">
                    <button
                      onClick={() => toggleDiscount(d)}
                      className={`px-2 py-0.5 text-[10px] uppercase font-bold border cursor-pointer ${
                        d.active
                          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                          : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      }`}
                    >
                      {d.active ? 'Active' : 'Paused'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'gift_cards' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Card Code</th>
                <th className="p-3">Customer</th>
                <th className="p-3 text-right">Initial</th>
                <th className="p-3 text-right">Remaining</th>
                <th className="p-3">Issued</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {giftCards.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#71717a]">
                    No gift cards issued yet.
                  </td>
                </tr>
              ) : (
                giftCards.map((g) => (
                  <tr key={g.id}>
                    <td className="p-3 font-mono font-bold text-white">{g.code}</td>
                    <td className="p-3 text-[#d4d4d8]">
                      {g.customer_name || 'Unassigned'} {g.customer_phone ? `(${g.customer_phone})` : ''}
                    </td>
                    <td className="p-3 text-right tabular-nums">₹{g.initial_balance}</td>
                    <td className="p-3 text-right font-bold text-emerald-400 tabular-nums">₹{g.remaining_balance}</td>
                    <td className="p-3 text-[#71717a]">{new Date(g.created_at).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'abandoned' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Customer</th>
                <th className="p-3">Items</th>
                <th className="p-3 text-right">Cart Value</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Recover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {abandonedCheckouts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#71717a]">
                    No abandoned checkouts recorded yet.
                  </td>
                </tr>
              ) : (
                abandonedCheckouts.map((ab) => {
                  const waUrl = `https://wa.me/91${ab.customer_phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Hi ${ab.customer_name || 'there'}! You left items worth ₹${ab.subtotal} in your Kapda Mafia bag. Complete your order using code MAFIA10 for 10% off: https://kapdamafia.vercel.app/store/clothing`
                  )}`;
                  return (
                    <tr key={ab.id}>
                      <td className="p-3 text-white font-semibold">
                        {ab.customer_name || 'Shopper'} <div className="text-[10px] text-[#71717a]">{ab.customer_phone}</div>
                      </td>
                      <td className="p-3 text-[#d4d4d8]">
                        {ab.items.map((x, idx) => (
                          <div key={idx}>
                            {x.quantity}× {x.name || x.id} ({x.size})
                          </div>
                        ))}
                      </td>
                      <td className="p-3 text-right font-bold text-white tabular-nums">₹{ab.subtotal}</td>
                      <td className="p-3 uppercase text-[10px] text-amber-300">{ab.recovery_status}</td>
                      <td className="p-3 text-right">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-semibold"
                        >
                          <MessageCircle className="h-3 w-3" /> WhatsApp Recover
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {discOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveDiscount} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Create Shopify Discount Code</h3>
            <input
              required
              placeholder="Code (e.g. WINTER15) *"
              value={discForm.code}
              onChange={(e) => setDiscForm({ ...discForm, code: e.target.value.toUpperCase() })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white font-mono"
            />
            <input
              placeholder="Campaign Title"
              value={discForm.title}
              onChange={(e) => setDiscForm({ ...discForm, title: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={discForm.type}
                onChange={(e) => setDiscForm({ ...discForm, type: e.target.value as OsDiscount['type'] })}
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed_amount">Fixed Amount (₹)</option>
                <option value="free_shipping">Free Shipping</option>
              </select>
              <input
                type="number"
                value={discForm.value}
                onChange={(e) => setDiscForm({ ...discForm, value: Number(e.target.value) })}
                placeholder="Value"
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
            <input
              type="number"
              value={discForm.min_order_amount}
              onChange={(e) => setDiscForm({ ...discForm, min_order_amount: Number(e.target.value) })}
              placeholder="Min Order Amount (₹)"
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDiscOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save Code
              </button>
            </div>
          </form>
        </div>
      )}

      {gcOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={issueGiftCard} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Issue Digital Gift Card</h3>
            <input
              type="number"
              required
              min={100}
              value={gcForm.initial_balance}
              onChange={(e) => setGcForm({ ...gcForm, initial_balance: Number(e.target.value) })}
              placeholder="Balance (₹)"
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="Customer Name (optional)"
              value={gcForm.customer_name}
              onChange={(e) => setGcForm({ ...gcForm, customer_name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="Customer Phone (optional)"
              value={gcForm.customer_phone}
              onChange={(e) => setGcForm({ ...gcForm, customer_phone: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setGcOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Generate Gift Card
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
