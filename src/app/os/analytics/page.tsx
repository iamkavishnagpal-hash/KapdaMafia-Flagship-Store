'use client';

import React, { useEffect, useState } from 'react';
import { OsShell } from '@/components/os-shell';
import { ShieldCheck, Loader2, AlertTriangle, Printer } from 'lucide-react';
import { DailyClosePanel } from './daily-close-panel';

interface DailyReport {
  business: { name: string; locationName: string; gstin: string | null };
  salesSummary: {
    invoiceCount: number;
    grossCollectionsPaise: number;
    netSalesPaise: number;
    taxTotalPaise: number;
    cogsPaise: number;
    grossProfitPaise: number;
  };
  tenders: Array<{ method: string; amountPaise: number }>;
  taxBreakdown: Array<{
    gstRateBps: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    taxTotalPaise: number;
  }>;
  trialBalance: {
    rows: Array<{ code: string; name: string; accountType: string; debitPaise: number; creditPaise: number }>;
    totalDebitPaise: number;
    totalCreditPaise: number;
    isBalanced: boolean;
  };
  recentMovements: Array<{
    id: string;
    movementType: string;
    qtyDelta: number;
    reason: string;
    sku: string;
    actorName: string;
    createdAt: string;
  }>;
}

function fmtInr(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  return `${neg ? '-' : ''}₹${Math.floor(abs / 100).toLocaleString('en-IN')}.${String(abs % 100).padStart(2, '0')}`;
}

export default function ReportsAndGlPage() {
  const [report, setReport] = useState<DailyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/business/v1/reports/daily', { cache: 'no-store' });
        if (res.status === 403) {
          setError('Your role does not have accounting:read / reports:read permission.');
          return;
        }
        if (res.ok) {
          setReport(await res.json());
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <OsShell
      title="Sales, GST & Trial Balance"
      actions={
        <button onClick={() => window.print()} className="os-btn-secondary text-xs">
          <Printer className="w-3.5 h-3.5" />
          <span>Print Report</span>
        </button>
      }
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        <DailyClosePanel formatPaise={fmtInr} />
        <div className="space-y-1">
          <h2 className="text-lg font-bold">All-time business reports</h2>
          <p className="text-sm text-[var(--ink-secondary)]">The sales summaries below show all posted sales for this business before deducting returns and expenses.</p>
        </div>
        {loading ? (
          <div className="py-20 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
            <span>Computing reconciled Trial Balance...</span>
          </div>
        ) : error ? (
          <div className="os-panel p-8 text-center space-y-2">
            <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
            <p className="text-sm font-semibold text-[#1B221E]">{error}</p>
          </div>
        ) : report ? (
          <>
            {/* Tender Summary + GST Slab Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="os-panel p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#1B221E] border-b border-[#EFECE5] pb-2">
                  Tender Collection Summary
                </h3>
                {report.tenders.length === 0 ? (
                  <p className="text-xs text-[#839188] py-4">No payments recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {report.tenders.map((t) => (
                      <div key={t.method} className="flex justify-between items-center p-2.5 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-xs">
                        <span className="font-semibold text-[#1B221E]">{t.method}</span>
                        <span className="font-mono font-bold text-[#1B221E]">{fmtInr(t.amountPaise)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="os-panel p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#1B221E] border-b border-[#EFECE5] pb-2">
                  GST Slab Summary (Output Liability)
                </h3>
                {report.taxBreakdown.length === 0 ? (
                  <p className="text-xs text-[#839188] py-4">No taxed sales posted yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="os-data-table">
                      <thead>
                        <tr>
                          <th>Rate</th>
                          <th className="text-right">Taxable</th>
                          <th className="text-right">CGST</th>
                          <th className="text-right">SGST</th>
                          <th className="text-right">IGST</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.taxBreakdown.map((b) => (
                          <tr key={b.gstRateBps}>
                            <td className="font-mono font-bold">{b.gstRateBps / 100}%</td>
                            <td className="text-right font-mono">{fmtInr(b.taxablePaise)}</td>
                            <td className="text-right font-mono">{fmtInr(b.cgstPaise)}</td>
                            <td className="text-right font-mono">{fmtInr(b.sgstPaise)}</td>
                            <td className="text-right font-mono">{fmtInr(b.igstPaise)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Balanced Trial Balance */}
            <div className="os-panel p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE5] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1B221E]">Trial Balance (Double-Entry GL)</h3>
                  <p className="text-[11px] text-[#525E57]">Every journal entry enforces SUM(debit) === SUM(credit) atomically.</p>
                </div>
                <span className={`os-pill ${report.trialBalance.isBalanced ? 'os-pill-success' : 'os-pill-danger'}`}>
                  <ShieldCheck className="w-3 h-3" />
                  {report.trialBalance.isBalanced ? 'BALANCED' : 'IMBALANCED'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="os-data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Account</th>
                      <th>Type</th>
                      <th className="text-right">Debit (Dr)</th>
                      <th className="text-right">Credit (Cr)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.trialBalance.rows.map((row) => (
                      <tr key={row.code}>
                        <td className="font-mono font-bold text-[#525E57]">{row.code}</td>
                        <td className="font-semibold text-[#1B221E]">{row.name}</td>
                        <td><span className="os-pill os-pill-neutral text-[9.5px]">{row.accountType}</span></td>
                        <td className="text-right font-mono">{fmtInr(row.debitPaise)}</td>
                        <td className="text-right font-mono">{fmtInr(row.creditPaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#FAF9F5] font-bold">
                      <td colSpan={3} className="px-4 py-3 text-xs uppercase tracking-wider text-[#1B221E]">
                        Total Trial Balance
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#1B221E]">
                        {fmtInr(report.trialBalance.totalDebitPaise)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#1B221E]">
                        {fmtInr(report.trialBalance.totalCreditPaise)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Append-Only Stock Movement Audit Trail */}
            <div className="os-panel p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#1B221E] border-b border-[#EFECE5] pb-2">
                Recent Stock Movements (Append-Only Ledger)
              </h3>
              <div className="overflow-x-auto">
                <table className="os-data-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Type</th>
                      <th className="text-right">Delta</th>
                      <th>Reason</th>
                      <th>Actor</th>
                      <th className="text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.recentMovements.map((m) => (
                      <tr key={m.id}>
                        <td className="font-mono font-bold">{m.sku}</td>
                        <td><span className="os-pill os-pill-neutral text-[9.5px]">{m.movementType}</span></td>
                        <td className={`text-right font-mono font-bold ${m.qtyDelta < 0 ? 'text-[#B44646]' : 'text-[#266842]'}`}>
                          {m.qtyDelta > 0 ? `+${m.qtyDelta}` : m.qtyDelta}
                        </td>
                        <td className="text-xs text-[#525E57]">{m.reason}</td>
                        <td className="text-xs text-[#1B221E]">{m.actorName}</td>
                        <td className="text-right font-mono text-[10.5px] text-[#839188]">
                          {new Date(m.createdAt).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </OsShell>
  );
}
