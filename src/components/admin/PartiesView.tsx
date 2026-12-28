'use client';

import { useState } from 'react';
import { Plus, IndianRupee } from 'lucide-react';
import type { OsParty, OsPayment, PartyType, PaymentMode } from '@/lib/os-db/types';

export default function PartiesView({
  parties,
  payments,
  onRefresh,
}: {
  parties: OsParty[];
  payments: OsPayment[];
  onRefresh: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    gstin: '',
    type: 'customer' as PartyType,
    billing_address: '',
    state_code: '06',
    opening_balance: 0,
  });
  const [payModal, setPayModal] = useState<{ party: OsParty; direction: 'in' | 'out' } | null>(null);
  const [payAmt, setPayAmt] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('upi');

  const toCollect = parties.reduce((s, p) => (p.balance > 0 ? s + p.balance : s), 0);
  const toPay = parties.reduce((s, p) => (p.balance < 0 ? s + Math.abs(p.balance) : s), 0);

  async function saveParty(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/admin/parties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    setModalOpen(false);
    setForm({ name: '', phone: '', gstin: '', type: 'customer', billing_address: '', state_code: '06', opening_balance: 0 });
    await onRefresh();
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payModal) return;
    await fetch('/api/admin/parties', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        party_id: payModal.party.id,
        party_name: payModal.party.name,
        direction: payModal.direction,
        amount: Number(payAmt),
        mode: payMode,
      }),
    });
    setPayModal(null);
    setPayAmt('');
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Parties & Khata Ledger</h2>
          <p className="text-xs text-[#a1a1aa]">
            Customers, wholesale buyers, and fabric/shoe suppliers with live Receivable & Payable balances.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Party
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-[#111114] border border-[#232329] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#a1a1aa]">Total To Collect (Receivable)</p>
          <p className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
            ₹{toCollect.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-[#111114] border border-[#232329] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#a1a1aa]">Total To Pay (Payable)</p>
          <p className="text-2xl font-black text-red-400 mt-1 tabular-nums">
            ₹{toPay.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-3">Party Name</th>
              <th className="p-3">Type</th>
              <th className="p-3">Phone / GSTIN</th>
              <th className="p-3 text-right">Balance</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {parties.map((p) => (
              <tr key={p.id} className="hover:bg-white/[0.02]">
                <td className="p-3 font-semibold text-white">{p.name}</td>
                <td className="p-3 uppercase text-[10px] text-[#a1a1aa]">{p.type}</td>
                <td className="p-3">
                  <div>{p.phone || '—'}</div>
                  {p.gstin && <div className="text-[10px] text-[#71717a]">GSTIN: {p.gstin}</div>}
                </td>
                <td className="p-3 text-right font-bold tabular-nums">
                  {p.balance > 0 ? (
                    <span className="text-emerald-400">₹{p.balance.toLocaleString('en-IN')} (Collect)</span>
                  ) : p.balance < 0 ? (
                    <span className="text-red-400">₹{Math.abs(p.balance).toLocaleString('en-IN')} (Pay)</span>
                  ) : (
                    <span className="text-[#71717a]">Settled</span>
                  )}
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      onClick={() => setPayModal({ party: p, direction: 'in' })}
                      className="px-2 py-1 text-[10px] border border-emerald-800/60 text-emerald-300 hover:bg-emerald-950/40 cursor-pointer flex items-center gap-1"
                    >
                      <IndianRupee className="h-3 w-3" /> In
                    </button>
                    <button
                      onClick={() => setPayModal({ party: p, direction: 'out' })}
                      className="px-2 py-1 text-[10px] border border-red-800/60 text-red-300 hover:bg-red-950/40 cursor-pointer flex items-center gap-1"
                    >
                      <IndianRupee className="h-3 w-3" /> Out
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Recent Payments */}
      <div className="bg-[#111114] border border-[#232329] p-4">
        <h3 className="text-sm font-bold text-white mb-3">Recent Payment Ledger</h3>
        <div className="space-y-2 text-xs">
          {payments.slice(0, 8).map((pay) => (
            <div key={pay.id} className="flex justify-between items-center border-b border-[#1e1e24] pb-2">
              <div>
                <span className="font-medium text-white">{pay.party_name}</span>
                <span className="text-[#71717a] ml-2">
                  {pay.mode.toUpperCase()} · {pay.reference || pay.notes}
                </span>
              </div>
              <span className={pay.direction === 'in' ? 'text-emerald-400 font-bold tabular-nums' : 'text-red-400 font-bold tabular-nums'}>
                {pay.direction === 'in' ? '+' : '−'}₹{pay.amount.toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveParty} className="w-full max-w-md bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Create Party</h3>
            <input
              required
              placeholder="Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as PartyType })}
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              >
                <option value="customer">Customer</option>
                <option value="supplier">Supplier</option>
                <option value="both">Both</option>
              </select>
              <input
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
            <input
              placeholder="GSTIN (Optional)"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="Billing Address"
              value={form.billing_address}
              onChange={(e) => setForm({ ...form, billing_address: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save Party
              </button>
            </div>
          </form>
        </div>
      )}

      {payModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={submitPayment} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">
              Payment {payModal.direction === 'in' ? 'In (Received)' : 'Out (Paid)'} · {payModal.party.name}
            </h3>
            <input
              type="number"
              required
              min={1}
              placeholder="Amount (₹)"
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value as PaymentMode)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Bank / Card</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayModal(null)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
