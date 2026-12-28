'use client';

import { useState } from 'react';
import { Printer, Truck } from 'lucide-react';
import type { BusinessProfileSettings, FulfillmentStatus, OsInvoice } from '@/lib/os-db/types';
import InvoicePrintModal from './InvoicePrintModal';

const STATUSES: FulfillmentStatus[] = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'];

export default function OrdersView({
  invoices,
  profile,
  onRefresh,
}: {
  invoices: OsInvoice[];
  profile: BusinessProfileSettings;
  onRefresh: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<'all' | FulfillmentStatus>('all');
  const [printInv, setPrintInv] = useState<OsInvoice | null>(null);
  const [editingTrack, setEditingTrack] = useState<{ id: string; courier: string; awb: string } | null>(null);

  const onlineOrders = invoices.filter((i) => i.source !== 'pos');
  const visible = onlineOrders.filter((o) => filter === 'all' || o.fulfillment_status === filter);

  async function updateStatus(id: string, fulfillment_status: FulfillmentStatus) {
    await fetch('/api/admin/invoices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, fulfillment_status }),
    });
    await onRefresh();
  }

  async function markRefunded(o: OsInvoice) {
    if (!confirm(`Process Return & Refund for ${o.invoice_no}? This marks it returned/refunded.`)) return;
    await fetch('/api/admin/invoices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: o.id, fulfillment_status: 'returned', payment_status: 'refunded' }),
    });
    await onRefresh();
  }

  async function markPaid(id: string) {
    await fetch('/api/admin/invoices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, payment_status: 'paid' }),
    });
    await onRefresh();
  }

  async function saveTracking(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTrack) return;
    await fetch('/api/admin/invoices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingTrack.id,
        courier_name: editingTrack.courier,
        tracking_no: editingTrack.awb,
        fulfillment_status: 'shipped',
      }),
    });
    setEditingTrack(null);
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Online Storefront Orders</h2>
          <p className="text-xs text-[#a1a1aa]">
            Live orders placed on kapdamafia.vercel.app. Manage dispatch, AWB tracking, and GST invoices.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending', 'confirmed', 'packed', 'shipped', 'delivered'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 text-[11px] uppercase tracking-wider border cursor-pointer ${
                filter === st ? 'bg-white text-black border-white font-bold' : 'bg-[#111114] text-[#a1a1aa] border-[#27272a]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-3">Order / Invoice</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Items</th>
              <th className="p-3 text-right">Amount</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Fulfillment</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-[#71717a]">
                  No online orders in this filter yet. Orders placed from the storefront appear here live.
                </td>
              </tr>
            ) : (
              visible.map((o) => (
                <tr key={o.id} className="hover:bg-white/[0.02]">
                  <td className="p-3">
                    <div className="font-bold text-white">{o.invoice_no}</div>
                    <div className="text-[11px] text-[#71717a]">
                      {new Date(o.created_at).toLocaleString('en-IN')}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="font-medium text-white">{o.customer_name}</div>
                    <div className="text-[11px] text-[#a1a1aa]">{o.customer_phone}</div>
                    {o.shipping_address?.city && (
                      <div className="text-[10px] text-[#71717a]">
                        {o.shipping_address.line1 ? `${o.shipping_address.line1}, ` : ''}
                        {o.shipping_address.city}
                        {o.shipping_address.state ? `, ${o.shipping_address.state}` : ''} — {o.shipping_address.pincode}
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    {o.items.map((it, idx) => (
                      <div key={idx} className="text-[11px] text-[#d4d4d8]">
                        {it.qty}× {it.name} ({it.size})
                      </div>
                    ))}
                  </td>
                  <td className="p-3 text-right font-bold text-white tabular-nums">
                    ₹{o.grand_total.toLocaleString('en-IN')}
                  </td>
                  <td className="p-3">
                    <span className="uppercase text-[10px] px-2 py-0.5 border border-[#27272a] bg-[#09090b] text-white">
                      {o.payment_mode} · {o.payment_status}
                    </span>
                    {o.payment_status !== 'paid' && (
                      <button
                        onClick={() => markPaid(o.id)}
                        className="block mt-1 text-[10px] text-emerald-400 hover:underline cursor-pointer"
                      >
                        Mark Paid
                      </button>
                    )}
                  </td>
                  <td className="p-3">
                    <select
                      value={o.fulfillment_status}
                      onChange={(e) => updateStatus(o.id, e.target.value as FulfillmentStatus)}
                      className="bg-[#09090b] border border-[#27272a] px-2 py-1 text-[11px] text-white uppercase"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {o.tracking_no && (
                      <div className="text-[10px] text-[#a1a1aa] mt-1">
                        {o.courier_name}: {o.tracking_no}
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() =>
                          setEditingTrack({ id: o.id, courier: o.courier_name || 'Delhivery', awb: o.tracking_no || '' })
                        }
                        title="Add Courier & AWB"
                        className="p-1.5 border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
                      >
                        <Truck className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setPrintInv(o)}
                        title="Print GST Invoice"
                        className="p-1.5 border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      {o.fulfillment_status !== 'returned' && (
                        <button
                          onClick={() => markRefunded(o)}
                          title="Process Return & Refund"
                          className="px-2 py-1 border border-red-900/50 text-[10px] text-red-400 hover:bg-red-950/40 cursor-pointer"
                        >
                          Refund
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editingTrack && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveTracking} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Dispatch & AWB Tracking</h3>
            <div>
              <label className="block text-[#a1a1aa] mb-1">Courier Partner</label>
              <input
                required
                value={editingTrack.courier}
                onChange={(e) => setEditingTrack({ ...editingTrack, courier: e.target.value })}
                className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-[#a1a1aa] mb-1">Tracking / AWB Number</label>
              <input
                required
                value={editingTrack.awb}
                onChange={(e) => setEditingTrack({ ...editingTrack, awb: e.target.value })}
                className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingTrack(null)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save & Mark Shipped
              </button>
            </div>
          </form>
        </div>
      )}

      {printInv && <InvoicePrintModal invoice={printInv} profile={profile} onClose={() => setPrintInv(null)} />}
    </div>
  );
}
