'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import type { OsAccount, OsJournalEntry } from '@/lib/os-db/types';

export default function AccountingView() {
  const [accounts, setAccounts] = useState<OsAccount[]>([]);
  const [journals, setJournals] = useState<OsJournalEntry[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [narration, setNarration] = useState('');
  const [debitAcc, setDebitAcc] = useState('acc_cash');
  const [creditAcc, setCreditAcc] = useState('acc_cap');
  const [amount, setAmount] = useState(0);
  const [err, setErr] = useState('');

  async function load() {
    const res = await fetch('/api/admin/erp', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setAccounts(data.accounts || []);
      setJournals(data.journals || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function postEntry(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const dAcc = accounts.find((a) => a.id === debitAcc);
    const cAcc = accounts.find((a) => a.id === creditAcc);
    if (!dAcc || !cAcc || amount <= 0) return;

    const res = await fetch('/api/admin/erp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'journal_entry',
        narration,
        lines: [
          { account_id: dAcc.id, account_name: dAcc.name, debit: Number(amount), credit: 0 },
          { account_id: cAcc.id, account_name: cAcc.name, debit: 0, credit: Number(amount) },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to post journal');
      return;
    }
    setModalOpen(false);
    setNarration('');
    setAmount(0);
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#dc2626]" /> Double-Entry Accounting & Trial Balance
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Chart of Accounts, Cashbook/Bankbook, Journal Vouchers & Trial Balance.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Post Journal Voucher
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
            Chart of Accounts & Trial Balance
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Account Name</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-right">Balance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td className="p-3 font-mono text-[#a1a1aa]">{a.code}</td>
                  <td className="p-3 font-semibold text-white">{a.name}</td>
                  <td className="p-3 uppercase text-[10px] text-[#71717a]">{a.type}</td>
                  <td className="p-3 text-right font-bold tabular-nums text-white">
                    ₹{a.balance.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
            Journal Ledger ({journals.length})
          </div>
          <div className="divide-y divide-[#1e1e24] max-h-96 overflow-y-auto text-xs">
            {journals.length === 0 ? (
              <p className="p-6 text-center text-[#71717a]">No manual journal entries posted yet.</p>
            ) : (
              journals.map((j) => (
                <div key={j.id} className="p-3 space-y-1">
                  <div className="flex justify-between font-bold text-white">
                    <span>{j.entry_no} · {j.narration}</span>
                    <span className="tabular-nums">₹{j.total_debit.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="text-[10px] text-[#a1a1aa]">
                    {j.entry_date} · {j.lines.map((l) => `${l.account_name} (${l.debit > 0 ? 'Dr ₹' + l.debit : 'Cr ₹' + l.credit})`).join(' | ')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={postEntry} className="w-full max-w-md bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Post Balanced Journal Voucher</h3>
            <input
              required
              placeholder="Narration (e.g. Owner capital deposit into bank) *"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div>
              <label className="block text-[#a1a1aa] mb-1">Debit Account (Dr)</label>
              <select value={debitAcc} onChange={(e) => setDebitAcc(e.target.value)} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white">
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#a1a1aa] mb-1">Credit Account (Cr)</label>
              <select value={creditAcc} onChange={(e) => setCreditAcc(e.target.value)} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white">
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                ))}
              </select>
            </div>
            <input
              type="number"
              required
              min={1}
              placeholder="Amount (₹)"
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            {err && <p className="text-red-400">{err}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">Post Journal</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
