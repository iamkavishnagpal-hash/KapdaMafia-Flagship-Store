'use client';

import { Download } from 'lucide-react';
import type { OsExpense, OsInvoice, OsProduct, OsPurchase } from '@/lib/os-db/types';

export default function ReportsView({
  invoices,
  products,
  purchases,
  expenses,
}: {
  invoices: OsInvoice[];
  products: OsProduct[];
  purchases: OsPurchase[];
  expenses: OsExpense[];
}) {
  const taxInvoices = invoices.filter((i) => i.doc_type === 'tax_invoice' && i.fulfillment_status !== 'cancelled');
  const totalSales = taxInvoices.reduce((s, i) => s + i.grand_total, 0);
  const totalTaxable = taxInvoices.reduce((s, i) => s + i.taxable_amount, 0);
  const totalGstOut = taxInvoices.reduce((s, i) => s + i.cgst_total + i.sgst_total + i.igst_total, 0);
  const totalInputGst = purchases.reduce((s, p) => s + (p.gst_total || 0), 0);
  const netGstPayable = Math.max(0, totalGstOut - totalInputGst);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalPurchases = purchases.reduce((s, p) => s + p.grand_total, 0);

  const estimatedCogs = taxInvoices.reduce((sum, inv) => {
    return (
      sum +
      inv.items.reduce((s, it) => {
        const prod = products.find((p) => p.id === it.product_id);
        return s + (prod?.cost_price || Math.round(it.unit_price * 0.48)) * it.qty;
      }, 0)
    );
  }, 0);
  const netProfit = totalTaxable - estimatedCogs - totalExpenses;

  const stockValuationCost = products.reduce((s, p) => {
    const qty = Object.values(p.stock || {}).reduce((a, b) => a + Number(b || 0), 0);
    return s + qty * (p.cost_price || 0);
  }, 0);
  const stockValuationRetail = products.reduce((s, p) => {
    const qty = Object.values(p.stock || {}).reduce((a, b) => a + Number(b || 0), 0);
    return s + qty * (p.price || 0);
  }, 0);

  // HSN-wise GSTR-1 summary
  const hsnMap = new Map<string, { hsn: string; qty: number; taxable: number; cgst: number; sgst: number; igst: number }>();
  for (const inv of taxInvoices) {
    for (const item of inv.items) {
      const key = `${item.hsn_code}_${item.gst_rate}`;
      const prev = hsnMap.get(key) || { hsn: `${item.hsn_code} (${item.gst_rate}%)`, qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      prev.qty += item.qty;
      prev.taxable += item.taxable_amount;
      prev.cgst += item.cgst_amount;
      prev.sgst += item.sgst_amount;
      prev.igst += item.igst_amount;
      hsnMap.set(key, prev);
    }
  }

  function exportCsv() {
    const rows = [
      ['Invoice No', 'Date', 'Channel', 'Customer', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Grand Total', 'Payment Status'],
      ...taxInvoices.map((i) => [
        i.invoice_no,
        i.created_at.slice(0, 10),
        i.source,
        `"${i.customer_name.replace(/"/g, '""')}"`,
        i.customer_gstin,
        i.taxable_amount.toFixed(2),
        i.cgst_total.toFixed(2),
        i.sgst_total.toFixed(2),
        i.igst_total.toFixed(2),
        i.grand_total.toFixed(2),
        i.payment_status,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kapda-mafia-gst-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">GST & Financial Reports</h2>
          <p className="text-xs text-[#a1a1aa]">
            GSTR-1 HSN summary, Profit & Loss snapshot, and live inventory valuation.
          </p>
        </div>
        <button
          onClick={exportCsv}
          className="bg-white text-black hover:bg-zinc-200 text-xs font-bold px-4 py-2 flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Sales CSV (CA)
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111114] border border-[#232329] p-4">
          <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Gross Sales (Taxable + GST)</p>
          <p className="text-2xl font-black text-white mt-1 tabular-nums">₹{totalSales.toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-[#71717a] mt-1">Taxable: ₹{totalTaxable.toFixed(0)}</p>
        </div>
        <div className="bg-[#111114] border border-[#232329] p-4">
          <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Output GST Collected</p>
          <p className="text-2xl font-black text-amber-300 mt-1 tabular-nums">₹{totalGstOut.toFixed(2)}</p>
          <p className="text-[11px] text-[#71717a] mt-1">Across {taxInvoices.length} invoices</p>
        </div>
        <div className="bg-[#111114] border border-[#232329] p-4">
          <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Purchases & Expenses</p>
          <p className="text-2xl font-black text-red-400 mt-1 tabular-nums">
            ₹{(totalPurchases + totalExpenses).toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-[#71717a] mt-1">
            Pur: ₹{totalPurchases.toLocaleString('en-IN')} · Exp: ₹{totalExpenses.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-[#111114] border border-[#232329] p-4">
          <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Stock Valuation (Retail)</p>
          <p className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
            ₹{stockValuationRetail.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-[#71717a] mt-1">Cost Value: ₹{stockValuationCost.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Profit & Loss + GSTR-3B Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111114] border border-[#232329] p-4 space-y-2 text-xs">
          <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
            Profit & Loss Statement (Estimated)
          </h3>
          <div className="flex justify-between">
            <span className="text-[#a1a1aa]">Net Sales (Excl. GST)</span>
            <span className="text-white font-semibold tabular-nums">₹{totalTaxable.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#a1a1aa]">Less: Cost of Goods Sold (COGS)</span>
            <span className="text-red-400 tabular-nums">−₹{estimatedCogs.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#a1a1aa]">Less: Shop Expenses</span>
            <span className="text-red-400 tabular-nums">−₹{totalExpenses.toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-[#232329] pt-2 text-sm font-black">
            <span className="text-white">Net Profit</span>
            <span className={netProfit >= 0 ? 'text-emerald-400 tabular-nums' : 'text-red-400 tabular-nums'}>
              ₹{netProfit.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="bg-[#111114] border border-[#232329] p-4 space-y-2 text-xs">
          <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
            GSTR-3B & ITC Reconciliation
          </h3>
          <div className="flex justify-between">
            <span className="text-[#a1a1aa]">Output GST (Sales)</span>
            <span className="text-white font-semibold tabular-nums">₹{totalGstOut.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#a1a1aa]">Input Tax Credit (Purchases)</span>
            <span className="text-emerald-400 tabular-nums">−₹{totalInputGst.toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-[#232329] pt-2 text-sm font-black">
            <span className="text-white">Net GST Payable</span>
            <span className="text-amber-300 tabular-nums">₹{netGstPayable.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* HSN-wise GSTR-1 Table */}
      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
          GSTR-1 HSN Summary
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] text-[#a1a1aa] uppercase text-[10px]">
            <tr>
              <th className="p-3">HSN (Rate)</th>
              <th className="p-3 text-right">Qty</th>
              <th className="p-3 text-right">Taxable Value</th>
              <th className="p-3 text-right">CGST</th>
              <th className="p-3 text-right">SGST</th>
              <th className="p-3 text-right">IGST</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {hsnMap.size === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#71717a]">
                  Generate invoices to see live HSN tax breakdown.
                </td>
              </tr>
            ) : (
              Array.from(hsnMap.values()).map((row) => (
                <tr key={row.hsn}>
                  <td className="p-3 font-semibold text-white">{row.hsn}</td>
                  <td className="p-3 text-right tabular-nums">{row.qty}</td>
                  <td className="p-3 text-right tabular-nums">₹{row.taxable.toFixed(2)}</td>
                  <td className="p-3 text-right tabular-nums">₹{row.cgst.toFixed(2)}</td>
                  <td className="p-3 text-right tabular-nums">₹{row.sgst.toFixed(2)}</td>
                  <td className="p-3 text-right tabular-nums">₹{row.igst.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
