'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { OsShell } from '@/components/os-shell';
import {
  Receipt,
  Wallet,
  Plus,
  Download,
  Search,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  X,
  Banknote,
  QrCode,
  CreditCard,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';

interface DailyReportInvoice {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  customerName: string;
  grandTotalPaise: number;
  taxableTotalPaise: number;
  taxTotalPaise: number;
}

interface DailyReport {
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
  recentInvoices: DailyReportInvoice[];
}

interface ExpenseRow {
  id: string;
  category: string;
  vendor: string;
  description: string;
  amountPaise: number;
  paymentMethod: 'CASH' | 'UPI' | 'CARD';
  createdAt: string;
  journalId?: string;
}

const EXPENSE_CATEGORIES = [
  'RENT',
  'UTILITIES',
  'PACKAGING',
  'LOGISTICS',
  'ALTERATIONS',
  'STAFF',
  'MARKETING',
  'OTHER',
] as const;

function fmtInr(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const r = Math.floor(abs / 100);
  const p = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}₹${r.toLocaleString('en-IN')}.${p}`;
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function asNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeExpense(raw: Record<string, unknown>): ExpenseRow {
  const method = String(raw.paymentMethod ?? raw.payment_method ?? 'CASH').toUpperCase();
  return {
    id: String(raw.id ?? ''),
    category: String(raw.category ?? 'OTHER').toUpperCase(),
    vendor: String(raw.vendor ?? '—'),
    description: String(raw.description ?? ''),
    amountPaise: asNumber(raw.amountPaise ?? raw.amount_paise, 0),
    paymentMethod: method === 'UPI' || method === 'CARD' ? method : 'CASH',
    createdAt: String(raw.createdAt ?? raw.created_at ?? raw.incurredAt ?? raw.incurred_at ?? ''),
    journalId: raw.journalId ? String(raw.journalId) : raw.journal_id ? String(raw.journal_id) : undefined,
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState<'invoices' | 'expenses'>('invoices');

  // Posted Invoices state (live from /api/business/v1/reports/daily)
  const [report, setReport] = useState<DailyReport | null>(null);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);
  const [invoicesForbidden, setInvoicesForbidden] = useState(false);
  const [invoiceSearch, setInvoiceSearch] = useState('');

  // Operating Expenses state (live from /api/business/v1/g3/expenses)
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [totalExpensesPaise, setTotalExpensesPaise] = useState(0);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [expensesError, setExpensesError] = useState<string | null>(null);
  const [expensesForbidden, setExpensesForbidden] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Feedback banner
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Record Expense Modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [category, setCategory] = useState<string>('PACKAGING');
  const [vendor, setVendor] = useState('');
  const [description, setDescription] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [submittingExpense, setSubmittingExpense] = useState(false);
  const [expenseFormError, setExpenseFormError] = useState<string | null>(null);

  const loadInvoices = useCallback(async () => {
    setLoadingInvoices(true);
    setInvoicesError(null);
    setInvoicesForbidden(false);
    try {
      const res = await fetch('/api/business/v1/reports/daily', { cache: 'no-store' });
      if (res.status === 403) {
        setInvoicesForbidden(true);
        setInvoicesError(
          'Your role does not have permission to view posted financial reports (reports:read).'
        );
        setReport(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setInvoicesError(String(data.error ?? 'Failed to load posted invoices.'));
        return;
      }
      setReport(data as unknown as DailyReport);
    } catch {
      setInvoicesError('Network error loading posted invoices.');
    } finally {
      setLoadingInvoices(false);
    }
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoadingExpenses(true);
    setExpensesError(null);
    setExpensesForbidden(false);
    try {
      const res = await fetch('/api/business/v1/g3/expenses', { cache: 'no-store' });
      if (res.status === 403) {
        setExpensesForbidden(true);
        setExpensesError(
          'Your role does not have permission to view operating expenses (reports:read).'
        );
        setExpenses([]);
        setTotalExpensesPaise(0);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setExpensesError(String(data.error ?? 'Failed to load operating expenses.'));
        return;
      }
      const rows = Array.isArray(data.expenses)
        ? data.expenses.map((r) => normalizeExpense(r as Record<string, unknown>))
        : [];
      setExpenses(rows);
      setTotalExpensesPaise(
        data.totalPaise !== undefined
          ? asNumber(data.totalPaise, 0)
          : rows.reduce((s, r) => s + r.amountPaise, 0)
      );
    } catch {
      setExpensesError('Network error loading operating expenses.');
    } finally {
      setLoadingExpenses(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
    loadExpenses();
  }, [loadInvoices, loadExpenses]);

  // Escape closes Record Expense modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && expenseModalOpen && !submittingExpense) {
        setExpenseModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expenseModalOpen, submittingExpense]);

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpenseFormError(null);
    const parsedRupees = Number(amountRupees);
    if (!vendor.trim()) {
      setExpenseFormError('Vendor name is required.');
      return;
    }
    if (!description.trim()) {
      setExpenseFormError('Enter a short description for the ledger entry.');
      return;
    }
    if (!Number.isFinite(parsedRupees) || parsedRupees <= 0) {
      setExpenseFormError('Enter a valid expense amount greater than ₹0.');
      return;
    }
    const amountPaise = Math.round(parsedRupees * 100);
    setSubmittingExpense(true);
    try {
      const res = await fetch('/api/business/v1/g3/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          vendor: vendor.trim(),
          description: description.trim(),
          amountPaise,
          paymentMethod,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 403) {
        setExpenseFormError(
          'Permission denied (403). Recording operating expenses requires Owner, Manager, or Accountant access (accounting:read).'
        );
        return;
      }
      if (!res.ok) {
        setExpenseFormError(String(data.error ?? 'Failed to post expense.'));
        return;
      }
      setSuccessBanner(
        `Expense recorded: ${vendor.trim()} (${fmtInr(amountPaise)} via ${paymentMethod}) posted to GL 5200 Operating Expenses.`
      );
      setVendor('');
      setDescription('');
      setAmountRupees('');
      setPaymentMethod('CASH');
      setExpenseModalOpen(false);
      await loadExpenses();
    } catch {
      setExpenseFormError('Network error while posting expense.');
    } finally {
      setSubmittingExpense(false);
    }
  };

  const recentInvoices = report?.recentInvoices ?? [];
  const filteredInvoices = recentInvoices.filter((inv) => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q)
    );
  });

  const filteredExpenses =
    selectedCategory === 'ALL'
      ? expenses
      : expenses.filter((ex) => ex.category === selectedCategory);

  const exportCsv = () => {
    if (activeTab === 'invoices') {
      const header = ['Invoice Number', 'Issued At', 'Customer', 'Taxable (INR)', 'GST (INR)', 'Grand Total (INR)'];
      const rows = filteredInvoices.map((i) => [
        escapeCsvCell(i.invoiceNumber),
        escapeCsvCell(i.issuedAt),
        escapeCsvCell(i.customerName),
        (i.taxableTotalPaise / 100).toFixed(2),
        (i.taxTotalPaise / 100).toFixed(2),
        (i.grandTotalPaise / 100).toFixed(2),
      ]);
      const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `posted-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const header = ['Date', 'Category', 'Vendor', 'Description', 'Payment Method', 'Amount (INR)', 'Journal ID'];
      const rows = filteredExpenses.map((ex) => [
        escapeCsvCell(ex.createdAt),
        escapeCsvCell(ex.category),
        escapeCsvCell(ex.vendor),
        escapeCsvCell(ex.description),
        escapeCsvCell(ex.paymentMethod),
        (ex.amountPaise / 100).toFixed(2),
        escapeCsvCell(ex.journalId ?? ''),
      ]);
      const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `operating-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const summary = report?.salesSummary;

  return (
    <OsShell
      title="Invoices & Expenses"
      subtitle="Posted GST invoices, operating expense ledger (GL 5200), and reconciled cash outflows."
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadInvoices();
              loadExpenses();
            }}
            className="os-btn-secondary min-h-[44px] sm:min-h-[36px] text-xs"
            aria-label="Refresh invoices and expenses"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#525E57]" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={
              activeTab === 'invoices' ? filteredInvoices.length === 0 : filteredExpenses.length === 0
            }
            className="os-btn-secondary min-h-[44px] sm:min-h-[36px] text-xs disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#525E57]" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setExpenseFormError(null);
              setExpenseModalOpen(true);
            }}
            disabled={expensesForbidden}
            className="os-btn-primary min-h-[44px] sm:min-h-[36px] text-xs disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5 text-[#7BD499]" />
            <span>Record Expense</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        {successBanner && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl bg-[#ECF7F0] border border-[#BEE3CD] text-[#266842] text-xs font-medium"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              aria-label="Dismiss notification"
              className="p-1 text-[#266842]/70 hover:text-[#266842] min-w-[32px] min-h-[32px] flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="os-kpi-card">
            <div className="os-kpi-label">
              <span>Gross Collections</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">
              {fmtInr(summary?.grossCollectionsPaise ?? 0)}
            </div>
            <div className="os-kpi-subtext">{summary?.invoiceCount ?? 0} posted invoices</div>
          </div>

          <div className="os-kpi-featured">
            <div className="os-kpi-label">
              <span className="font-bold text-[#1B221E]">Net Sales (Ex-GST)</span>
              <span className="os-pill os-pill-sage">GL 4000</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">
              {fmtInr(summary?.netSalesPaise ?? 0)}
            </div>
            <div className="os-kpi-subtext">Excludes output GST trust</div>
          </div>

          <div className="os-kpi-card">
            <div className="os-kpi-label">
              <span>Output GST Liability</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">
              {fmtInr(summary?.taxTotalPaise ?? 0)}
            </div>
            <div className="os-kpi-subtext">
              CGST {fmtInr(summary?.cgstPaise ?? 0)} • SGST {fmtInr(summary?.sgstPaise ?? 0)}
            </div>
          </div>

          <div className="os-kpi-card">
            <div className="os-kpi-label">
              <span>Operating Expenses</span>
              <span className="os-pill os-pill-neutral">GL 5200</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl text-[#B44646]">
              {fmtInr(totalExpensesPaise)}
            </div>
            <div className="os-kpi-subtext">{expenses.length} recorded vouchers</div>
          </div>
        </section>

        {/* Segmented Workspace Tabs */}
        <div
          role="tablist"
          aria-label="Invoices and expenses workspaces"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F5] border border-[#E5E2DA]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invoices'}
            onClick={() => setActiveTab('invoices')}
            className={`px-4 min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'invoices'
                ? 'bg-white text-[#1B221E] border border-[#E5E2DA] shadow-2xs'
                : 'text-[#525E57] hover:text-[#1B221E] border border-transparent'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Posted Invoices ({recentInvoices.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'expenses'}
            onClick={() => setActiveTab('expenses')}
            className={`px-4 min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'expenses'
                ? 'bg-white text-[#1B221E] border border-[#E5E2DA] shadow-2xs'
                : 'text-[#525E57] hover:text-[#1B221E] border border-transparent'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Operating Expenses ({expenses.length})</span>
          </button>
        </div>

        {/* TAB 1: POSTED INVOICES */}
        {activeTab === 'invoices' && (
          <div className="os-hardware-card">
            <div className="os-hardware-inner p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[#E5E2DA]">
                <div>
                  <h3 className="font-bold text-sm text-[#1B221E]">Posted Tax Invoices</h3>
                  <p className="text-xs text-[#525E57] mt-0.5">
                    Live reconciled invoices issued from Counter POS
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#839188]" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Search invoice # or customer..."
                    className="w-full min-h-[44px] sm:min-h-[36px] pl-9 pr-3 text-xs bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                  />
                </div>
              </div>

              {loadingInvoices ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
                  <span>Loading posted invoices...</span>
                </div>
              ) : invoicesError ? (
                <div className="py-10 text-center space-y-3">
                  <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
                  <p className="text-sm font-semibold text-[#1B221E]">
                    {invoicesForbidden ? 'Access Restricted (403)' : 'Unable to Load Invoices'}
                  </p>
                  <p className="text-xs text-[#525E57] max-w-md mx-auto">{invoicesError}</p>
                  {!invoicesForbidden && (
                    <button type="button" onClick={loadInvoices} className="os-btn-secondary min-h-[44px] sm:min-h-[36px]">
                      Retry
                    </button>
                  )}
                </div>
              ) : filteredInvoices.length === 0 ? (
                <div className="py-10 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] space-y-2">
                  <Receipt className="w-5 h-5 text-[#839188] mx-auto" />
                  <p className="text-xs font-semibold text-[#1B221E]">
                    {recentInvoices.length === 0 ? 'No posted invoices yet' : 'No invoices match your search'}
                  </p>
                  <p className="text-[11px] text-[#839188]">
                    {recentInvoices.length === 0
                      ? 'Complete a checkout in Counter POS to generate an immutable GST invoice.'
                      : 'Try clearing your search filter.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="hidden md:block os-table-wrap">
                    <table className="os-data-table">
                      <thead>
                        <tr>
                          <th className="text-left">Invoice Number</th>
                          <th className="text-left">Issued At</th>
                          <th className="text-left">Customer</th>
                          <th className="text-right">Taxable Value</th>
                          <th className="text-right">GST Total</th>
                          <th className="text-right">Grand Total</th>
                          <th className="text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInvoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="font-mono font-bold text-[#1B221E]">{inv.invoiceNumber}</td>
                            <td className="font-mono text-[11px] text-[#525E57]">
                              {fmtDateTime(inv.issuedAt)}
                            </td>
                            <td className="font-medium text-[#1B221E]">{inv.customerName}</td>
                            <td className="text-right font-mono text-[#525E57]">
                              {fmtInr(inv.taxableTotalPaise)}
                            </td>
                            <td className="text-right font-mono text-[#839188]">
                              {fmtInr(inv.taxTotalPaise)}
                            </td>
                            <td className="text-right font-mono font-bold text-[#1B221E]">
                              {fmtInr(inv.grandTotalPaise)}
                            </td>
                            <td className="text-right">
                              <Link
                                href="/os/returns"
                                className="text-xs text-[#5A7360] font-semibold hover:underline inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Return</span>
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden space-y-3">
                    {filteredInvoices.map((inv) => (
                      <div key={inv.id} className="os-mobile-order-card">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-xs text-[#1B221E]">
                            {inv.invoiceNumber}
                          </span>
                          <span className="font-mono text-[10px] text-[#839188]">
                            {fmtDateTime(inv.issuedAt)}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-[#1B221E]">{inv.customerName}</div>
                        <div className="grid grid-cols-3 gap-2 bg-[#FAF9F5] p-2.5 rounded-lg border border-[#E5E2DA] text-center text-xs">
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#839188] block">Taxable</span>
                            <span className="font-mono text-[#525E57]">{fmtInr(inv.taxableTotalPaise)}</span>
                          </div>
                          <div className="border-x border-[#E5E2DA]">
                            <span className="text-[10px] uppercase font-bold text-[#839188] block">GST</span>
                            <span className="font-mono text-[#839188]">{fmtInr(inv.taxTotalPaise)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#839188] block">Total</span>
                            <span className="font-mono font-bold text-[#1B221E]">
                              {fmtInr(inv.grandTotalPaise)}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-end pt-1">
                          <Link
                            href="/os/returns"
                            className="os-btn-secondary min-h-[44px] text-xs inline-flex"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Process Return</span>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: OPERATING EXPENSES */}
        {activeTab === 'expenses' && (
          <div className="os-hardware-card">
            <div className="os-hardware-inner p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[#E5E2DA]">
                <div>
                  <h3 className="font-bold text-sm text-[#1B221E]">Operating Expenses Ledger</h3>
                  <p className="text-xs text-[#525E57] mt-0.5">
                    Balanced double-entry vouchers (Dr 5200 Operating Expenses, Cr Cash/UPI/Card)
                  </p>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto bg-[#FAF9F5] p-1 rounded-lg border border-[#E5E2DA]">
                  {(['ALL', ...EXPENSE_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 min-h-[36px] sm:min-h-[30px] rounded text-[11px] font-semibold whitespace-nowrap transition-all ${
                        selectedCategory === cat
                          ? 'bg-white text-[#1B221E] shadow-2xs border border-[#E5E2DA]'
                          : 'text-[#525E57] border border-transparent hover:text-[#1B221E]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {loadingExpenses ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
                  <span>Loading operating expenses...</span>
                </div>
              ) : expensesError ? (
                <div className="py-10 text-center space-y-3">
                  <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
                  <p className="text-sm font-semibold text-[#1B221E]">
                    {expensesForbidden ? 'Access Restricted (403)' : 'Unable to Load Expenses'}
                  </p>
                  <p className="text-xs text-[#525E57] max-w-md mx-auto">{expensesError}</p>
                  {!expensesForbidden && (
                    <button type="button" onClick={loadExpenses} className="os-btn-secondary min-h-[44px] sm:min-h-[36px]">
                      Retry
                    </button>
                  )}
                </div>
              ) : filteredExpenses.length === 0 ? (
                <div className="py-10 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] space-y-2.5">
                  <Wallet className="w-5 h-5 text-[#839188] mx-auto" />
                  <p className="text-xs font-semibold text-[#1B221E]">
                    {expenses.length === 0
                      ? 'No operating expenses recorded yet'
                      : `No expenses in ${selectedCategory}`}
                  </p>
                  <p className="text-[11px] text-[#839188]">
                    Record store rent, packaging, courier, or alteration bills to keep cash drawer variance accurate.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setExpenseFormError(null);
                      setExpenseModalOpen(true);
                    }}
                    className="os-btn-primary min-h-[44px] sm:min-h-[36px] text-xs inline-flex"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#7BD499]" />
                    <span>Record First Expense</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="hidden md:block os-table-wrap">
                    <table className="os-data-table">
                      <thead>
                        <tr>
                          <th className="text-left">Date</th>
                          <th className="text-left">Category</th>
                          <th className="text-left">Vendor</th>
                          <th className="text-left">Description</th>
                          <th className="text-left">Mode</th>
                          <th className="text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredExpenses.map((ex) => (
                          <tr key={ex.id}>
                            <td className="font-mono text-[11px] text-[#525E57]">
                              {fmtDateTime(ex.createdAt)}
                            </td>
                            <td>
                              <span className="os-pill os-pill-neutral">{ex.category}</span>
                            </td>
                            <td className="font-semibold text-[#1B221E]">{ex.vendor}</td>
                            <td className="text-[#525E57] max-w-[260px]">
                              <div className="truncate">{ex.description}</div>
                              {ex.journalId && (
                                <span className="block font-mono text-[10px] text-[#839188] truncate">
                                  GL: {ex.journalId}
                                </span>
                              )}
                            </td>
                            <td>
                              <span className="os-pill os-pill-info">{ex.paymentMethod}</span>
                            </td>
                            <td className="text-right font-mono font-bold text-[#B44646]">
                              -{fmtInr(ex.amountPaise)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden space-y-3">
                    {filteredExpenses.map((ex) => (
                      <div key={ex.id} className="os-mobile-order-card">
                        <div className="flex items-center justify-between gap-2">
                          <span className="os-pill os-pill-neutral">{ex.category}</span>
                          <span className="font-mono font-bold text-xs text-[#B44646]">
                            -{fmtInr(ex.amountPaise)}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-[#1B221E]">{ex.vendor}</div>
                        <p className="text-xs text-[#525E57]">{ex.description}</p>
                        <div className="flex items-center justify-between pt-1 border-t border-[#EFECE5] text-[10.5px]">
                          <span className="os-pill os-pill-info">{ex.paymentMethod}</span>
                          <span className="font-mono text-[#839188]">{fmtDateTime(ex.createdAt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* RECORD EXPENSE MODAL */}
      {expenseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingExpense) setExpenseModalOpen(false);
          }}
        >
          <form
            onSubmit={handleRecordExpense}
            className="bg-white border border-[#E5E2DA] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="flex items-start justify-between p-5 border-b border-[#E5E2DA]">
              <div>
                <span className="os-pill os-pill-neutral mb-1">GL 5200 • OPERATING EXPENSES</span>
                <h2 id="expense-modal-title" className="text-base font-bold text-[#1B221E]">
                  Record Operating Expense
                </h2>
                <p className="text-xs text-[#525E57] mt-0.5">
                  Posts Dr Operating Expenses / Cr selected payment tender.
                </p>
              </div>
              <button
                type="button"
                disabled={submittingExpense}
                onClick={() => setExpenseModalOpen(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center text-[#839188] hover:text-[#1B221E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {expenseFormError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF2F2] border border-[#F6CECE] text-[#B44646]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{expenseFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="expense-category" className="block font-semibold text-[#1B221E] mb-1.5">
                    Category
                  </label>
                  <select
                    id="expense-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#1B221E] font-medium focus:outline-none focus:border-[#5A7360]"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="expense-amount" className="block font-semibold text-[#1B221E] mb-1.5">
                    Amount (₹)
                  </label>
                  <input
                    id="expense-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    placeholder="850.00"
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] font-mono font-bold text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="expense-vendor" className="block font-semibold text-[#1B221E] mb-1.5">
                  Vendor / Payee
                </label>
                <input
                  id="expense-vendor"
                  type="text"
                  required
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                  placeholder="e.g., Bharat Packaging House, DTDC Courier"
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                />
              </div>

              <div>
                <label htmlFor="expense-desc" className="block font-semibold text-[#1B221E] mb-1.5">
                  Description
                </label>
                <input
                  id="expense-desc"
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., 200 rigid cotton garment bags & tissue wraps"
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                />
              </div>

              <div>
                <div className="font-semibold text-[#1B221E] mb-1.5">Paid From</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'CASH' as const, label: 'Cash', icon: <Banknote className="w-4 h-4" /> },
                    { id: 'UPI' as const, label: 'UPI', icon: <QrCode className="w-4 h-4" /> },
                    { id: 'CARD' as const, label: 'Card', icon: <CreditCard className="w-4 h-4" /> },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`min-h-[44px] rounded-lg border font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        paymentMethod === m.id
                          ? 'bg-[#171E1A] text-white border-[#171E1A]'
                          : 'bg-[#FAF9F5] text-[#1B221E] border-[#E5E2DA] hover:bg-[#F0ECE4]'
                      }`}
                    >
                      {m.icon}
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
                {paymentMethod === 'CASH' && (
                  <p className="text-[11px] text-[#525E57] mt-1.5">
                    Cash expenses automatically reduce the expected drawer cash in the open POS shift.
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-[#E5E2DA] bg-[#FAF9F5] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submittingExpense}
                onClick={() => setExpenseModalOpen(false)}
                className="os-btn-secondary min-h-[44px] text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingExpense}
                className="os-btn-primary min-h-[44px] text-xs disabled:opacity-50"
              >
                {submittingExpense ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Posting Voucher...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#7BD499]" />
                    <span>Post Expense</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </OsShell>
  );
}
