'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { OsShell } from '@/components/os-shell';
import {
  CheckCircle2,
  CreditCard,
  Boxes,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Database,
  AlertTriangle,
} from 'lucide-react';

interface DailyReport {
  business: {
    id: string;
    name: string;
    industryPack: string;
    isDemo: boolean;
    gstin: string | null;
    locationName: string;
  };
  salesSummary: {
    invoiceCount: number;
    grossCollectionsPaise: number;
    discountsPaise: number;
    netSalesPaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    taxTotalPaise: number;
    cogsPaise: number;
    grossProfitPaise: number;
  };
  tenders: Array<{ method: string; amountPaise: number }>;
  stockValuation: {
    units: number;
    costValuePaise: number;
    retailValuePaise: number;
  };
  trialBalance: {
    totalDebitPaise: number;
    totalCreditPaise: number;
    isBalanced: boolean;
  };
  recentInvoices: Array<{
    id: string;
    invoiceNumber: string;
    issuedAt: string;
    customerName: string;
    grandTotalPaise: number;
    taxableTotalPaise: number;
    taxTotalPaise: number;
  }>;
}

function fmtInr(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  return `${neg ? '-' : ''}₹${Math.floor(abs / 100).toLocaleString('en-IN')}.${String(abs % 100).padStart(2, '0')}`;
}

export default function OverviewPage() {
  const [report, setReport] = useState<DailyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/business/v1/reports/daily', { cache: 'no-store' });
        if (res.status === 403) {
          if (active) setError('Your role does not have permission to view executive financial reports. Use Counter POS.');
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as DailyReport;
          if (active) setReport(data);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <OsShell
      title="Executive Cockpit"
      subtitle="Live reconciled financials, double-entry Trial Balance verification, and atomic POS operations."
      actions={
        <div className="flex items-center gap-2">
          <Link href="/os/inventory" className="os-btn-secondary text-xs">
            <Boxes className="w-3.5 h-3.5" />
            <span>Inventory</span>
          </Link>
          <Link href="/os/pos" className="os-btn-primary text-xs">
            <CreditCard className="w-3.5 h-3.5 text-[#7BD499]" />
            <span>New POS Bill</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-xs font-mono text-[#839188] gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
            <span>Loading reconciled ledger snapshot...</span>
          </div>
        ) : error ? (
          <div className="os-panel p-8 text-center space-y-3">
            <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
            <p className="text-sm font-semibold text-[#1B221E]">{error}</p>
            <Link href="/os/pos" className="os-btn-primary inline-flex">
              Open Counter POS
            </Link>
          </div>
        ) : report ? (
          <>
            {/* Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#E5E2DA]">
              <div className="flex items-center gap-2.5 text-xs">
                <Database className="w-4 h-4 text-[#5A7360]" />
                <span className="font-bold text-[#1B221E]">{report.business.name}</span>
                <span className="text-[#839188] font-mono">• {report.business.locationName}</span>
                {report.business.gstin && (
                  <span className="hidden sm:inline font-mono text-[11px] text-[#525E57]">
                    GSTIN {report.business.gstin}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`os-pill ${
                    report.trialBalance.isBalanced ? 'os-pill-success' : 'os-pill-danger'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  {report.trialBalance.isBalanced
                    ? `TRIAL BALANCE OK • Dr = Cr (${fmtInr(report.trialBalance.totalDebitPaise)})`
                    : 'LEDGER OUT OF BALANCE'}
                </span>
              </div>
            </div>

            {/* KPI Row */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div className="os-kpi-card">
                <div className="os-kpi-label">
                  <span>Gross Collections</span>
                </div>
                <div className="os-kpi-value">{fmtInr(report.salesSummary.grossCollectionsPaise)}</div>
                <div className="os-kpi-subtext">{report.salesSummary.invoiceCount} posted invoices</div>
              </div>

              <div className="os-kpi-featured">
                <div className="os-kpi-label">
                  <span className="font-bold text-[#1B221E]">Net Sales (Ex-GST)</span>
                  <span className="os-pill os-pill-sage">GL 4000</span>
                </div>
                <div className="os-kpi-value">{fmtInr(report.salesSummary.netSalesPaise)}</div>
                <div className="os-kpi-subtext">Strictly excludes GST liability</div>
              </div>

              <div className="os-kpi-card">
                <div className="os-kpi-label">
                  <span>Output GST Liability</span>
                </div>
                <div className="os-kpi-value">{fmtInr(report.salesSummary.taxTotalPaise)}</div>
                <div className="os-kpi-subtext font-mono text-[10px]">
                  CGST {fmtInr(report.salesSummary.cgstPaise)} • SGST {fmtInr(report.salesSummary.sgstPaise)}
                </div>
              </div>

              <div className="os-kpi-card">
                <div className="os-kpi-label">
                  <span>Gross Profit</span>
                </div>
                <div className="os-kpi-value">{fmtInr(report.salesSummary.grossProfitPaise)}</div>
                <div className="os-kpi-subtext">COGS {fmtInr(report.salesSummary.cogsPaise)}</div>
              </div>

              <div className="os-kpi-card">
                <div className="os-kpi-label">
                  <span>Stock On Hand</span>
                </div>
                <div className="os-kpi-value">
                  {report.stockValuation.units} <span className="text-xs font-normal text-[#839188]">units</span>
                </div>
                <div className="os-kpi-subtext">
                  Cost {fmtInr(report.stockValuation.costValuePaise)}
                </div>
              </div>
            </section>

            {/* Quick Action Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link href="/os/pos" className="os-panel p-5 hover:border-[#5A7360] transition-colors flex items-center justify-between group">
                <div>
                  <h3 className="text-sm font-bold text-[#1B221E]">Counter POS Billing</h3>
                  <p className="text-xs text-[#525E57] mt-1">Server GST quote &amp; atomic invoice commit</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#839188] group-hover:text-[#5A7360]" />
              </Link>
              <Link href="/os/analytics" className="os-panel p-5 hover:border-[#5A7360] transition-colors flex items-center justify-between group">
                <div>
                  <h3 className="text-sm font-bold text-[#1B221E]">Daily Close &amp; Trial Balance</h3>
                  <p className="text-xs text-[#525E57] mt-1">GST slabs, tenders, and GL account totals</p>
                </div>
                <BarChart3 className="w-4 h-4 text-[#839188] group-hover:text-[#5A7360]" />
              </Link>
              <Link href="/os/settings" className="os-panel p-5 hover:border-[#5A7360] transition-colors flex items-center justify-between group">
                <div>
                  <h3 className="text-sm font-bold text-[#1B221E]">Backups &amp; Workspaces</h3>
                  <p className="text-xs text-[#525E57] mt-1">SHA-256 verified SQLite snapshots &amp; new entities</p>
                </div>
                <CheckCircle2 className="w-4 h-4 text-[#839188] group-hover:text-[#5A7360]" />
              </Link>
            </section>

            {/* Recent Posted Invoices */}
            <section className="os-panel p-5">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E5E2DA]">
                <div>
                  <h3 className="font-bold text-sm text-[#1B221E]">Recent Posted Invoices</h3>
                  <p className="text-xs text-[#525E57] mt-0.5">Immutable FY-sequenced records from local DB</p>
                </div>
                <Link href="/os/analytics" className="text-xs font-semibold text-[#5A7360] hover:underline flex items-center gap-1">
                  <span>Full Report</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {report.recentInvoices.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-[#FAF9F5] border border-dashed border-[#D2CEBF] space-y-2">
                  <p className="text-xs font-semibold text-[#1B221E]">No invoices posted yet in this workspace.</p>
                  <p className="text-[11px] text-[#525E57]">Open Counter POS to ring up your first verified atomic sale.</p>
                  <Link href="/os/pos" className="os-btn-primary inline-flex text-xs mt-1">
                    Open POS Terminal
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="os-data-table">
                    <thead>
                      <tr>
                        <th>Invoice #</th>
                        <th>Customer</th>
                        <th className="text-right">Net Sales</th>
                        <th className="text-right">GST</th>
                        <th className="text-right">Grand Total</th>
                        <th className="text-right">Issued</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.recentInvoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="font-mono font-bold text-[#5A7360]">{inv.invoiceNumber}</td>
                          <td className="font-semibold text-[#1B221E]">{inv.customerName}</td>
                          <td className="text-right font-mono">{fmtInr(inv.taxableTotalPaise)}</td>
                          <td className="text-right font-mono text-[#839188]">{fmtInr(inv.taxTotalPaise)}</td>
                          <td className="text-right font-mono font-bold">{fmtInr(inv.grandTotalPaise)}</td>
                          <td className="text-right font-mono text-[11px] text-[#839188]">
                            {new Date(inv.issuedAt).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </OsShell>
  );
}
