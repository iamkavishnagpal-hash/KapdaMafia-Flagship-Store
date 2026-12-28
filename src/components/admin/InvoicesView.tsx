'use client';

import { useState } from 'react';
import { Printer, Search, IndianRupee } from 'lucide-react';
import type { BusinessProfileSettings, OsInvoice, PaymentMode } from '@/lib/os-db/types';
import InvoicePrintModal from './InvoicePrintModal';

export default function InvoicesView({
  invoices,
  profile,
  onRefresh,
}: {
  invoices: OsInvoice[];
  profile: BusinessProfileSettings;
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid' | 'partial'>('all');
  const [printInv, setPrintInv] = useState<OsInvoice | null>(null);
  const [collecting, setCollecting] = useState<OsInvoice | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMode, setCollectMode] = useState<PaymentMode>('upi');

  const filtered = invoices.filter((inv) => {
    const q = search.toLowerCase();
    const matchQ =
      !q ||
      inv.invoice_no.toLowerCase().includes(q) ||
      inv.customer_name.toLowerCase().includes(q) ||
      inv.customer_phone.toLowerCase().includes(q);
    const matchS = statusFilter === 'all' || inv.payment_status === statusFilter;
    return matchQ && matchS;
  });

  async function handleCollect(e: React.FormEvent) {
    e.preventDefault();
    if (!collecting) return;
    await fetch('/api/admin/parties', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        party_id: collecting.party_id,
        party_name: collecting.customer_name,
        invoice_id: collecting.id,
        direction: 'in',
        amount: Number(collectAmt),
        mode: collectMode,
        reference: collecting.invoice_no,
      }),
    });
    setCollecting(null);
    setCollectAmt('');
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Sales Register & GST Invoices</h2>
          <p className="text-xs text-[#a1a1aa]">
            All POS bills and online storefront invoices. Reprint A4/80mm receipts or collect pending dues.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 bg-[#111114] border border-[#232329] p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice no, customer, phone…"
            className="w-full bg-[#09090b] border border-[#27272a] pl-9 pr-3 py-2 text-xs text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'paid' | 'unpaid' | 'partial')}
          className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-xs text-white"
        >
          <option value="all">All Payment Status</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="unpaid">Unpaid / Credit</option>
        </select>
      </div>

      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-3">Invoice No</th>
              <th className="p-3">Channel</th>
              <th className="p-3">Party / Customer</th>
              <th className="p-3 text-right">Taxable</th>
              <th className="p-3 text-right">GST</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-right">Balance Due</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#71717a]">
                  No invoices yet. Create your first GST bill in POS & Billing.
                </td>
              </tr>
            ) : (
              filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-white/[0.02]">
                  <td className="p-3">
                    <div className="font-bold text-white">{inv.invoice_no}</div>
                    <div className="text-[10px] text-[#71717a]">
                      {new Date(inv.created_at).toLocaleDateString('en-IN')}
                    </div>
                  </td>
                  <td className="p-3 uppercase text-[10px] text-[#a1a1aa]">{inv.source}</td>
                  <td className="p-3">
                    <div className="text-white font-medium">{inv.customer_name}</div>
                    <div className="text-[10px] text-[#71717a]">{inv.customer_phone}</div>
                  </td>
                  <td className="p-3 text-right tabular-nums">₹{Math.round(inv.taxable_amount).toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right tabular-nums">
                    ₹{Math.round(inv.cgst_total + inv.sgst_total + inv.igst_total).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-right font-bold text-white tabular-nums">
                    ₹{inv.grand_total.toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-right tabular-nums text-amber-300">
                    {inv.balance_due > 0 ? `₹${inv.balance_due.toLocaleString('en-IN')}` : '—'}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 text-[10px] uppercase font-semibold border ${
                        inv.payment_status === 'paid'
                          ? 'border-emerald-800/60 bg-emerald-950/40 text-emerald-300'
                          : 'border-amber-800/60 bg-amber-950/40 text-amber-300'
                      }`}
                    >
                      {inv.payment_status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex gap-1.5">
                      {inv.balance_due > 0 && (
                        <button
                          onClick={() => {
                            setCollecting(inv);
                            setCollectAmt(String(inv.balance_due));
                          }}
                          title="Record Payment In"
                          className="px-2 py-1 text-[10px] bg-emerald-700 hover:bg-emerald-600 text-white flex items-center gap-1 cursor-pointer"
                        >
                          <IndianRupee className="h-3 w-3" /> Collect
                        </button>
                      )}
                      <button
                        onClick={() => setPrintInv(inv)}
                        title="Print / Download GST Invoice"
                        className="p-1.5 border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {collecting && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleCollect} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Collect Payment · {collecting.invoice_no}</h3>
            <p className="text-[#a1a1aa]">
              Balance Due: <strong className="text-white">₹{collecting.balance_due.toLocaleString('en-IN')}</strong>
            </p>
            <input
              type="number"
              required
              max={collecting.balance_due}
              min={1}
              value={collectAmt}
              onChange={(e) => setCollectAmt(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <select
              value={collectMode}
              onChange={(e) => setCollectMode(e.target.value as PaymentMode)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCollecting(null)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-emerald-600 text-white font-semibold">
                Record Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {printInv && <InvoicePrintModal invoice={printInv} profile={profile} onClose={() => setPrintInv(null)} />}
    </div>
  );
}
