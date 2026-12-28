'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { OsExpense, OsParty, OsProduct, OsPurchase, PaymentMode } from '@/lib/os-db/types';

export default function PurchasesExpensesView({
  purchases,
  expenses,
  products,
  parties,
  onRefresh,
}: {
  purchases: OsPurchase[];
  expenses: OsExpense[];
  products: OsProduct[];
  parties: OsParty[];
  onRefresh: () => Promise<void>;
}) {
  const [tab, setTab] = useState<'purchases' | 'expenses'>('purchases');
  const [purOpen, setPurOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);

  const [billNo, setBillNo] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [prodId, setProdId] = useState(products[0]?.id || '');
  const [size, setSize] = useState('M');
  const [qty, setQty] = useState(10);
  const [costPrice, setCostPrice] = useState(650);
  const [paidAmt, setPaidAmt] = useState('');

  const [expForm, setExpForm] = useState({
    category: 'Rent',
    title: '',
    amount: 0,
    payment_mode: 'upi' as PaymentMode,
    expense_date: new Date().toISOString().slice(0, 10),
  });

  const suppliers = parties.filter((p) => p.type === 'supplier' || p.type === 'both');

  async function savePurchase(e: React.FormEvent) {
    e.preventDefault();
    const prod = products.find((p) => p.id === prodId);
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!prod) return;
    const total = Math.round(costPrice * qty * (1 + (prod.gst_rate || 5) / 100));
    await fetch('/api/admin/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bill_no: billNo,
        supplier_id: sup?.id || null,
        supplier_name: sup?.name || 'Direct Mill Purchase',
        supplier_gstin: sup?.gstin || '',
        items: [
          {
            product_id: prod.id,
            name: prod.name,
            size,
            qty: Number(qty),
            cost_price: Number(costPrice),
            gst_rate: prod.gst_rate,
            line_total: total,
          },
        ],
        paid_amount: paidAmt !== '' ? Number(paidAmt) : total,
      }),
    });
    setPurOpen(false);
    setBillNo('');
    setPaidAmt('');
    await onRefresh();
  }

  async function saveExpense(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/admin/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'expense', ...expForm }),
    });
    setExpOpen(false);
    setExpForm({ category: 'Rent', title: '', amount: 0, payment_mode: 'upi', expense_date: new Date().toISOString().slice(0, 10) });
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Purchases & Shop Expenses</h2>
          <p className="text-xs text-[#a1a1aa]">
            Record supplier stock-in bills (auto-updates inventory) and track daily store expenses.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPurOpen(true)}
            className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Purchase Bill (Stock-In)
          </button>
          <button
            onClick={() => setExpOpen(true)}
            className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Expense
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-[#232329]">
        <button
          onClick={() => setTab('purchases')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
            tab === 'purchases' ? 'border-[#dc2626] text-white' : 'border-transparent text-[#a1a1aa]'
          }`}
        >
          Purchase Bills ({purchases.length})
        </button>
        <button
          onClick={() => setTab('expenses')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
            tab === 'expenses' ? 'border-[#dc2626] text-white' : 'border-transparent text-[#a1a1aa]'
          }`}
        >
          Shop Expenses ({expenses.length})
        </button>
      </div>

      {tab === 'purchases' ? (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Bill No</th>
                <th className="p-3">Supplier</th>
                <th className="p-3">Items Added</th>
                <th className="p-3 text-right">Total (incl. GST)</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#71717a]">
                    No purchase bills recorded yet.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-bold text-white">{p.bill_no}</td>
                    <td className="p-3 text-white">{p.supplier_name}</td>
                    <td className="p-3 text-[#d4d4d8]">
                      {p.items.map((it, idx) => (
                        <div key={idx}>
                          +{it.qty}× {it.name} ({it.size}) @ ₹{it.cost_price}
                        </div>
                      ))}
                    </td>
                    <td className="p-3 text-right font-bold text-white tabular-nums">
                      ₹{p.grand_total.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 uppercase text-[10px] text-[#a1a1aa]">{p.payment_status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Category</th>
                <th className="p-3">Particulars</th>
                <th className="p-3">Mode</th>
                <th className="p-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#71717a]">
                    No expenses logged yet.
                  </td>
                </tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="p-3 text-[#a1a1aa]">{ex.expense_date}</td>
                    <td className="p-3 uppercase text-[10px] text-white">{ex.category}</td>
                    <td className="p-3 text-white">{ex.title}</td>
                    <td className="p-3 uppercase text-[10px] text-[#a1a1aa]">{ex.payment_mode}</td>
                    <td className="p-3 text-right font-bold text-red-400 tabular-nums">
                      ₹{ex.amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {purOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={savePurchase} className="w-full max-w-md bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Record Purchase Bill (Stock-In)</h3>
            <input
              required
              placeholder="Supplier Bill No (e.g. LKM-902) *"
              value={billNo}
              onChange={(e) => setBillNo(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              <option value="">Direct Mill / Walk-in Supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={prodId}
              onChange={(e) => setProdId(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="Size (M)" className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} placeholder="Qty" className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
              <input type="number" min={1} value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} placeholder="Cost ₹" className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            </div>
            <input
              type="number"
              placeholder="Paid Amount (leave blank for full paid)"
              value={paidAmt}
              onChange={(e) => setPaidAmt(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPurOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save & Add Stock
              </button>
            </div>
          </form>
        </div>
      )}

      {expOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveExpense} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Log Shop Expense</h3>
            <select
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {['Rent', 'Electricity', 'Packaging', 'Staff Salary', 'Marketing', 'Courier', 'Maintenance', 'Other'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              required
              placeholder="Expense description *"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Amount (₹)"
              value={expForm.amount || ''}
              onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setExpOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
