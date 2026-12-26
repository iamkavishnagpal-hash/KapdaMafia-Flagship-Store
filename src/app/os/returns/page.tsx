'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { OsShell } from '@/components/os-shell';
import {
  RotateCcw,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  X,
  Banknote,
  QrCode,
  CreditCard,
  Clock,
  ShieldCheck,
  RefreshCw,
  PackageCheck,
  PackageX,
  Lock,
  Unlock,
} from 'lucide-react';

interface InvoiceLine {
  variantId: string;
  sku?: string;
  name?: string;
  itemName?: string;
  variantLabel?: string;
  soldQty: number;
  returnedQty: number;
  remainingQty: number;
  unitPricePaise: number;
  gstRateBps?: number;
}

interface ReturnableInvoice {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  customerName: string;
  grandTotalPaise: number;
  taxableTotalPaise?: number;
  taxTotalPaise?: number;
  lines: InvoiceLine[];
}

interface CreditNoteLine {
  variantId: string;
  sku?: string;
  name?: string;
  qty: number;
  condition: 'RESTOCK' | 'DAMAGED';
  refundPaise?: number;
  lineTotalPaise?: number;
}

interface CreditNote {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  invoiceNumber?: string;
  issuedAt: string;
  reason: string;
  refundMethod: 'CASH' | 'UPI' | 'CARD';
  grandTotalPaise: number;
  taxableTotalPaise?: number;
  taxTotalPaise?: number;
  journalId?: string;
  lines: CreditNoteLine[];
}

interface ShiftRecord {
  id: string;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt: string | null;
  openedBy?: string | null;
  closedBy?: string | null;
  openingCashPaise: number;
  cashSalesPaise: number;
  cashExpensesPaise: number;
  cashRefundsPaise: number;
  expectedCashPaise: number;
  countedCashPaise: number | null;
  variancePaise: number | null;
  varianceReason: string | null;
}

interface ReturnDraftLine {
  variantId: string;
  qty: number;
  condition: 'RESTOCK' | 'DAMAGED';
}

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

function normalizeInvoice(raw: Record<string, unknown>): ReturnableInvoice {
  const rawLines = Array.isArray(raw.lines)
    ? raw.lines
    : Array.isArray(raw.items)
      ? raw.items
      : [];

  const lines: InvoiceLine[] = rawLines.map((l) => {
    const row = l as Record<string, unknown>;
    const soldQty = asNumber(row.soldQty ?? row.qty ?? row.quantity, 0);
    const returnedQty = asNumber(row.returnedQty ?? row.alreadyReturnedQty, 0);
    const remainingQty = Math.max(0, asNumber(row.remainingQty ?? row.returnableQty, soldQty - returnedQty));
    const displayName = String(
      row.name ??
        ([row.itemName, row.variantLabel].filter(Boolean).join(' — ') || row.sku || row.variantId || 'Line Item')
    );
    return {
      variantId: String(row.variantId ?? row.variant_id ?? ''),
      sku: row.sku ? String(row.sku) : undefined,
      name: displayName,
      soldQty,
      returnedQty,
      remainingQty,
      unitPricePaise: asNumber(row.unitPricePaise ?? row.unit_price_paise, 0),
      gstRateBps: row.gstRateBps !== undefined ? asNumber(row.gstRateBps, 0) : undefined,
    };
  });

  return {
    id: String(raw.id ?? raw.invoiceId ?? raw.invoice_id ?? ''),
    invoiceNumber: String(raw.invoiceNumber ?? raw.invoice_number ?? raw.id ?? 'INV'),
    issuedAt: String(raw.issuedAt ?? raw.issued_at ?? raw.createdAt ?? raw.created_at ?? ''),
    customerName: String(raw.customerName ?? raw.customer_name ?? 'Walk-in Customer'),
    grandTotalPaise: asNumber(raw.grandTotalPaise ?? raw.grand_total_paise, 0),
    taxableTotalPaise:
      raw.taxableTotalPaise !== undefined || raw.taxable_total_paise !== undefined
        ? asNumber(raw.taxableTotalPaise ?? raw.taxable_total_paise, 0)
        : undefined,
    taxTotalPaise:
      raw.taxTotalPaise !== undefined || raw.tax_total_paise !== undefined
        ? asNumber(raw.taxTotalPaise ?? raw.tax_total_paise, 0)
        : undefined,
    lines,
  };
}

function normalizeCreditNote(raw: Record<string, unknown>): CreditNote {
  const rawLines = Array.isArray(raw.lines) ? raw.lines : [];
  const lines: CreditNoteLine[] = rawLines.map((l) => {
    const row = l as Record<string, unknown>;
    const cond = String(row.condition ?? 'RESTOCK').toUpperCase();
    return {
      variantId: String(row.variantId ?? row.variant_id ?? ''),
      sku: row.sku ? String(row.sku) : undefined,
      name: row.name ? String(row.name) : undefined,
      qty: asNumber(row.qty ?? row.quantity, 0),
      condition: cond === 'DAMAGED' ? 'DAMAGED' : 'RESTOCK',
      refundPaise:
        row.refundPaise !== undefined || row.lineTotalPaise !== undefined || row.total_paise !== undefined
          ? asNumber(row.refundPaise ?? row.lineTotalPaise ?? row.total_paise, 0)
          : undefined,
    };
  });

  const method = String(raw.refundMethod ?? raw.refund_method ?? 'CASH').toUpperCase();
  return {
    id: String(raw.id ?? ''),
    creditNoteNumber: String(
      raw.creditNoteNumber ?? raw.credit_note_number ?? raw.number ?? raw.id ?? 'CN'
    ),
    invoiceId: String(raw.invoiceId ?? raw.invoice_id ?? ''),
    invoiceNumber: raw.invoiceNumber
      ? String(raw.invoiceNumber)
      : raw.invoice_number
        ? String(raw.invoice_number)
        : undefined,
    issuedAt: String(raw.issuedAt ?? raw.issued_at ?? raw.createdAt ?? raw.created_at ?? ''),
    reason: String(raw.reason ?? 'Customer return'),
    refundMethod: method === 'UPI' || method === 'CARD' ? method : 'CASH',
    grandTotalPaise: asNumber(
      raw.grandTotalPaise ?? raw.grand_total_paise ?? raw.totalRefundPaise ?? raw.refundTotalPaise,
      0
    ),
    taxableTotalPaise:
      raw.taxableTotalPaise !== undefined || raw.taxable_total_paise !== undefined
        ? asNumber(raw.taxableTotalPaise ?? raw.taxable_total_paise, 0)
        : undefined,
    taxTotalPaise:
      raw.taxTotalPaise !== undefined || raw.tax_total_paise !== undefined
        ? asNumber(raw.taxTotalPaise ?? raw.tax_total_paise, 0)
        : undefined,
    journalId: raw.journalId ? String(raw.journalId) : raw.journal_id ? String(raw.journal_id) : undefined,
    lines,
  };
}

function normalizeShift(raw: Record<string, unknown>): ShiftRecord {
  const status = String(raw.status ?? (raw.closedAt || raw.closed_at ? 'CLOSED' : 'OPEN')).toUpperCase();
  const opening = asNumber(raw.openingCashPaise ?? raw.opening_cash_paise, 0);
  const cashSales = asNumber(raw.cashSalesPaise ?? raw.cash_sales_paise, 0);
  const cashExpenses = asNumber(raw.cashExpensesPaise ?? raw.cash_expenses_paise, 0);
  const cashRefunds = asNumber(raw.cashRefundsPaise ?? raw.cash_refunds_paise, 0);
  const computedExpected = opening + cashSales - cashExpenses - cashRefunds;
  const expected =
    raw.expectedCashPaise !== undefined || raw.expected_cash_paise !== undefined
      ? asNumber(raw.expectedCashPaise ?? raw.expected_cash_paise, computedExpected)
      : computedExpected;
  const countedRaw = raw.countedCashPaise ?? raw.counted_cash_paise;
  const counted = countedRaw !== null && countedRaw !== undefined ? asNumber(countedRaw, 0) : null;
  const varianceRaw = raw.variancePaise ?? raw.variance_paise;
  const variance =
    varianceRaw !== null && varianceRaw !== undefined
      ? asNumber(varianceRaw, 0)
      : counted !== null
        ? counted - expected
        : null;

  return {
    id: String(raw.id ?? ''),
    status: status === 'CLOSED' ? 'CLOSED' : 'OPEN',
    openedAt: String(raw.openedAt ?? raw.opened_at ?? raw.createdAt ?? raw.created_at ?? ''),
    closedAt: raw.closedAt
      ? String(raw.closedAt)
      : raw.closed_at
        ? String(raw.closed_at)
        : null,
    openedBy: raw.openedBy ? String(raw.openedBy) : raw.opened_by ? String(raw.opened_by) : null,
    closedBy: raw.closedBy ? String(raw.closedBy) : raw.closed_by ? String(raw.closed_by) : null,
    openingCashPaise: opening,
    cashSalesPaise: cashSales,
    cashExpensesPaise: cashExpenses,
    cashRefundsPaise: cashRefunds,
    expectedCashPaise: expected,
    countedCashPaise: counted,
    variancePaise: variance,
    varianceReason: raw.varianceReason
      ? String(raw.varianceReason)
      : raw.variance_reason
        ? String(raw.variance_reason)
        : null,
  };
}

export default function ReturnsPage() {
  const [activeTab, setActiveTab] = useState<'returns' | 'shifts'>('returns');

  // Returns state
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [invoices, setInvoices] = useState<ReturnableInvoice[]>([]);
  const [loadingReturns, setLoadingReturns] = useState(true);
  const [returnsError, setReturnsError] = useState<string | null>(null);
  const [returnsForbidden, setReturnsForbidden] = useState(false);

  // Shifts state
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [loadingShifts, setLoadingShifts] = useState(true);
  const [shiftsError, setShiftsError] = useState<string | null>(null);
  const [shiftsForbidden, setShiftsForbidden] = useState(false);

  // Global feedback banner
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Return modal state
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [draftLines, setDraftLines] = useState<Record<string, ReturnDraftLine>>({});
  const [returnReason, setReturnReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnFormError, setReturnFormError] = useState<string | null>(null);

  // Shift modals state
  const [openShiftModalOpen, setOpenShiftModalOpen] = useState(false);
  const [openingCashRupees, setOpeningCashRupees] = useState('2000');
  const [submittingOpenShift, setSubmittingOpenShift] = useState(false);
  const [openShiftError, setOpenShiftError] = useState<string | null>(null);

  const [closeShiftModalOpen, setCloseShiftModalOpen] = useState(false);
  const [countedCashRupees, setCountedCashRupees] = useState('');
  const [varianceReason, setVarianceReason] = useState('');
  const [submittingCloseShift, setSubmittingCloseShift] = useState(false);
  const [closeShiftError, setCloseShiftError] = useState<string | null>(null);

  const loadReturns = useCallback(async () => {
    setLoadingReturns(true);
    setReturnsError(null);
    setReturnsForbidden(false);
    try {
      const res = await fetch('/api/business/v1/g3/returns', { cache: 'no-store' });
      if (res.status === 403) {
        setReturnsForbidden(true);
        setReturnsError('Your role does not have permission to view returns and invoices (invoice:read).');
        setCreditNotes([]);
        setInvoices([]);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setReturnsError(String(data.error ?? 'Failed to load returns workspace.'));
        return;
      }
      const cnList = Array.isArray(data.creditNotes)
        ? data.creditNotes.map((r) => normalizeCreditNote(r as Record<string, unknown>))
        : [];
      const invList = Array.isArray(data.invoices)
        ? data.invoices.map((r) => normalizeInvoice(r as Record<string, unknown>))
        : [];
      setCreditNotes(cnList);
      setInvoices(invList);
    } catch {
      setReturnsError('Network error loading returns & credit notes.');
    } finally {
      setLoadingReturns(false);
    }
  }, []);

  const loadShifts = useCallback(async () => {
    setLoadingShifts(true);
    setShiftsError(null);
    setShiftsForbidden(false);
    try {
      const res = await fetch('/api/business/v1/g3/shifts', { cache: 'no-store' });
      if (res.status === 403) {
        setShiftsForbidden(true);
        setShiftsError('Your role does not have permission to manage POS shifts (pos:sell).');
        setShifts([]);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setShiftsError(String(data.error ?? 'Failed to load shift ledger.'));
        return;
      }
      const list = Array.isArray(data.shifts)
        ? data.shifts.map((r) => normalizeShift(r as Record<string, unknown>))
        : [];
      setShifts(list);
    } catch {
      setShiftsError('Network error loading shift cash records.');
    } finally {
      setLoadingShifts(false);
    }
  }, []);

  useEffect(() => {
    loadReturns();
    loadShifts();
  }, [loadReturns, loadShifts]);

  // Keyboard Escape handler for all modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (returnModalOpen && !submittingReturn) {
        setReturnModalOpen(false);
      } else if (openShiftModalOpen && !submittingOpenShift) {
        setOpenShiftModalOpen(false);
      } else if (closeShiftModalOpen && !submittingCloseShift) {
        setCloseShiftModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    returnModalOpen,
    submittingReturn,
    openShiftModalOpen,
    submittingOpenShift,
    closeShiftModalOpen,
    submittingCloseShift,
  ]);

  const openReturnModal = (invoice?: ReturnableInvoice) => {
    setReturnFormError(null);
    setReturnReason('');
    setRefundMethod('CASH');
    const target = invoice ?? invoices.find((i) => i.lines.some((l) => l.remainingQty > 0)) ?? invoices[0];
    if (target) {
      setSelectedInvoiceId(target.id);
      const nextDraft: Record<string, ReturnDraftLine> = {};
      for (const l of target.lines) {
        nextDraft[l.variantId] = { variantId: l.variantId, qty: 0, condition: 'RESTOCK' };
      }
      setDraftLines(nextDraft);
    } else {
      setSelectedInvoiceId('');
      setDraftLines({});
    }
    setReturnModalOpen(true);
  };

  const handleInvoiceSelection = (invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    setReturnFormError(null);
    const inv = invoices.find((i) => i.id === invoiceId);
    const nextDraft: Record<string, ReturnDraftLine> = {};
    if (inv) {
      for (const l of inv.lines) {
        nextDraft[l.variantId] = { variantId: l.variantId, qty: 0, condition: 'RESTOCK' };
      }
    }
    setDraftLines(nextDraft);
  };

  const updateDraftLine = (variantId: string, patch: Partial<ReturnDraftLine>, maxQty: number) => {
    setReturnFormError(null);
    setDraftLines((prev) => {
      const current = prev[variantId] ?? { variantId, qty: 0, condition: 'RESTOCK' as const };
      const nextQty =
        patch.qty !== undefined ? Math.max(0, Math.min(maxQty, Math.floor(patch.qty))) : current.qty;
      return {
        ...prev,
        [variantId]: {
          ...current,
          ...patch,
          qty: nextQty,
        },
      };
    });
  };

  const selectedInvoice = invoices.find((i) => i.id === selectedInvoiceId) ?? null;

  const selectedReturnLines = Object.values(draftLines).filter((l) => l.qty > 0);
  const estimatedRefundPaise = selectedInvoice
    ? selectedReturnLines.reduce((sum, dl) => {
        const invLine = selectedInvoice.lines.find((il) => il.variantId === dl.variantId);
        return sum + (invLine ? invLine.unitPricePaise * dl.qty : 0);
      }, 0)
    : 0;

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setReturnFormError(null);
    if (!selectedInvoiceId) {
      setReturnFormError('Please select a posted invoice to return against.');
      return;
    }
    if (selectedReturnLines.length === 0) {
      setReturnFormError('Select at least 1 unit to return.');
      return;
    }
    if (!returnReason.trim()) {
      setReturnFormError('A return reason is required for the audit ledger.');
      return;
    }

    setSubmittingReturn(true);
    try {
      const res = await fetch('/api/business/v1/g3/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: selectedInvoiceId,
          lines: selectedReturnLines.map((l) => ({
            variantId: l.variantId,
            qty: l.qty,
            condition: l.condition,
          })),
          reason: returnReason.trim(),
          refundMethod,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 403) {
        setReturnFormError('Permission denied (403). Issuing credit notes requires pos:sell or inventory:adjust role.');
        return;
      }
      if (!res.ok) {
        setReturnFormError(String(data.error ?? 'Failed to issue credit note.'));
        return;
      }

      const cnRef = String(
        data.creditNoteNumber ??
          (data.creditNote as Record<string, unknown> | undefined)?.creditNoteNumber ??
          'Credit note'
      );
      setSuccessBanner(`${cnRef} posted cleanly. Balanced GL reversal and inventory audit recorded.`);
      setReturnModalOpen(false);
      await Promise.all([loadReturns(), loadShifts()]);
    } catch {
      setReturnFormError('Network error while posting credit note.');
    } finally {
      setSubmittingReturn(false);
    }
  };

  const activeShift = shifts.find((s) => s.status === 'OPEN') ?? null;

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpenShiftError(null);
    const amountRupees = Number(openingCashRupees);
    if (!Number.isFinite(amountRupees) || amountRupees < 0) {
      setOpenShiftError('Enter a valid non-negative opening cash float.');
      return;
    }
    const openingCashPaise = Math.round(amountRupees * 100);
    setSubmittingOpenShift(true);
    try {
      const res = await fetch('/api/business/v1/g3/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'OPEN',
          openingCashPaise,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 403) {
        setOpenShiftError('Permission denied (403). Opening a shift requires pos:sell permission.');
        return;
      }
      if (!res.ok) {
        setOpenShiftError(String(data.error ?? 'Unable to open shift.'));
        return;
      }
      setSuccessBanner(`Cash shift opened with ${fmtInr(openingCashPaise)} float.`);
      setOpenShiftModalOpen(false);
      await loadShifts();
    } catch {
      setOpenShiftError('Network error opening cash shift.');
    } finally {
      setSubmittingOpenShift(false);
    }
  };

  const openCloseShiftModal = () => {
    if (!activeShift) return;
    setCloseShiftError(null);
    setCountedCashRupees((activeShift.expectedCashPaise / 100).toFixed(2));
    setVarianceReason('');
    setCloseShiftModalOpen(true);
  };

  const parsedCountedPaise = Number.isFinite(Number(countedCashRupees))
    ? Math.round(Number(countedCashRupees) * 100)
    : null;
  const previewVariancePaise =
    activeShift && parsedCountedPaise !== null
      ? parsedCountedPaise - activeShift.expectedCashPaise
      : null;

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    setCloseShiftError(null);
    const num = Number(countedCashRupees);
    if (!countedCashRupees.trim() || !Number.isFinite(num) || num < 0) {
      setCloseShiftError('Enter a valid non-negative counted drawer cash amount.');
      return;
    }
    const countedCashPaise = Math.round(num * 100);
    const diff = countedCashPaise - activeShift.expectedCashPaise;
    if (diff !== 0 && !varianceReason.trim()) {
      setCloseShiftError('Please note a reason for the cash drawer variance.');
      return;
    }
    setSubmittingCloseShift(true);
    try {
      const res = await fetch('/api/business/v1/g3/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLOSE',
          shiftId: activeShift.id,
          countedCashPaise,
          varianceReason: varianceReason.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 403) {
        setCloseShiftError('Permission denied (403). Closing a shift requires pos:sell permission.');
        return;
      }
      if (!res.ok) {
        setCloseShiftError(String(data.error ?? 'Unable to close shift.'));
        return;
      }
      setSuccessBanner(
        `Shift closed and reconciled. Variance: ${fmtInr(diff)}${diff === 0 ? ' (Balanced)' : ''}.`
      );
      setCloseShiftModalOpen(false);
      await loadShifts();
    } catch {
      setCloseShiftError('Network error closing cash shift.');
    } finally {
      setSubmittingCloseShift(false);
    }
  };

  // Summary metrics
  const totalRefundedPaise = creditNotes.reduce((acc, cn) => acc + cn.grandTotalPaise, 0);
  const restockedUnits = creditNotes.reduce(
    (acc, cn) => acc + cn.lines.filter((l) => l.condition === 'RESTOCK').reduce((s, l) => s + l.qty, 0),
    0
  );
  const damagedUnits = creditNotes.reduce(
    (acc, cn) => acc + cn.lines.filter((l) => l.condition === 'DAMAGED').reduce((s, l) => s + l.qty, 0),
    0
  );
  const returnableInvoiceCount = invoices.filter((inv) =>
    inv.lines.some((l) => l.remainingQty > 0)
  ).length;

  return (
    <OsShell
      title="Returns & Shift Closing"
      subtitle="Credit notes with RESTOCK vs DAMAGED disposition, balanced GL reversals, and POS drawer reconciliation."
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadReturns();
              loadShifts();
            }}
            className="os-btn-secondary min-h-[44px] sm:min-h-[36px] text-xs"
            aria-label="Refresh returns and shifts"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#525E57]" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {activeTab === 'returns' ? (
            <button
              type="button"
              onClick={() => openReturnModal()}
              disabled={returnsForbidden || invoices.length === 0}
              className="os-btn-primary min-h-[44px] sm:min-h-[36px] text-xs disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#7BD499]" />
              <span>Issue Credit Note</span>
            </button>
          ) : activeShift ? (
            <button
              type="button"
              onClick={openCloseShiftModal}
              disabled={shiftsForbidden}
              className="os-btn-primary min-h-[44px] sm:min-h-[36px] text-xs disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5 text-[#FBE5A3]" />
              <span>Close Shift</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOpenShiftError(null);
                setOpenShiftModalOpen(true);
              }}
              disabled={shiftsForbidden}
              className="os-btn-primary min-h-[44px] sm:min-h-[36px] text-xs disabled:opacity-50"
            >
              <Unlock className="w-3.5 h-3.5 text-[#7BD499]" />
              <span>Open Cash Shift</span>
            </button>
          )}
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
          <div className="os-kpi-featured">
            <div className="os-kpi-label">
              <span className="font-bold text-[#1B221E]">Credit Notes Refunded</span>
              <span className="os-pill os-pill-sage">{creditNotes.length}</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">{fmtInr(totalRefundedPaise)}</div>
            <div className="os-kpi-subtext">Reversed revenue &amp; output GST</div>
          </div>

          <div className="os-kpi-card">
            <div className="os-kpi-label">
              <span>Disposition Split</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">
              {restockedUnits} <span className="text-xs font-normal text-[#839188]">/ {damagedUnits}</span>
            </div>
            <div className="os-kpi-subtext">
              <span className="text-[#266842]">{restockedUnits} restocked</span>
              <span>•</span>
              <span className="text-[#B44646]">{damagedUnits} damaged</span>
            </div>
          </div>

          <div className="os-kpi-card">
            <div className="os-kpi-label">
              <span>Returnable Invoices</span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">{returnableInvoiceCount}</div>
            <div className="os-kpi-subtext">With remaining returnable qty</div>
          </div>

          <div className="os-kpi-card">
            <div className="os-kpi-label">
              <span>Active POS Shift</span>
              <span className={`os-pill ${activeShift ? 'os-pill-success' : 'os-pill-neutral'}`}>
                {activeShift ? 'OPEN' : 'CLOSED'}
              </span>
            </div>
            <div className="os-kpi-value text-base sm:text-2xl">
              {activeShift ? fmtInr(activeShift.expectedCashPaise) : '—'}
            </div>
            <div className="os-kpi-subtext">
              {activeShift
                ? `Expected drawer • Float ${fmtInr(activeShift.openingCashPaise)}`
                : 'No open cash drawer session'}
            </div>
          </div>
        </section>

        {/* Workspace Tab Switcher */}
        <div
          role="tablist"
          aria-label="Returns and shift closing workspaces"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F5] border border-[#E5E2DA]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'returns'}
            onClick={() => setActiveTab('returns')}
            className={`px-4 min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'returns'
                ? 'bg-white text-[#1B221E] border border-[#E5E2DA] shadow-2xs'
                : 'text-[#525E57] hover:text-[#1B221E] border border-transparent'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Returns &amp; Credit Notes</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'shifts'}
            onClick={() => setActiveTab('shifts')}
            className={`px-4 min-h-[44px] sm:min-h-[38px] rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'shifts'
                ? 'bg-white text-[#1B221E] border border-[#E5E2DA] shadow-2xs'
                : 'text-[#525E57] hover:text-[#1B221E] border border-transparent'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" />
            <span>Shift Cash Closing</span>
            {activeShift && <span className="w-2 h-2 rounded-full bg-[#266842]" aria-hidden="true" />}
          </button>
        </div>

        {/* TAB 1: RETURNS & CREDIT NOTES */}
        {activeTab === 'returns' && (
          <div className="space-y-6">
            {loadingReturns ? (
              <div className="os-panel p-12 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
                <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
                <span>Loading credit notes &amp; returnable invoices...</span>
              </div>
            ) : returnsError ? (
              <div className="os-panel p-8 text-center space-y-3">
                <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
                <p className="text-sm font-semibold text-[#1B221E]">
                  {returnsForbidden ? 'Access Restricted (403)' : 'Unable to Load Returns'}
                </p>
                <p className="text-xs text-[#525E57] max-w-md mx-auto">{returnsError}</p>
                {!returnsForbidden && (
                  <button type="button" onClick={loadReturns} className="os-btn-secondary min-h-[44px] sm:min-h-[36px]">
                    Retry
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Credit Notes Ledger */}
                <div className="os-hardware-card">
                  <div className="os-hardware-inner p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E5E2DA]">
                      <div>
                        <h3 className="font-bold text-sm text-[#1B221E]">Issued Credit Notes</h3>
                        <p className="text-xs text-[#525E57] mt-0.5">
                          Immutable return vouchers with proportional GST and COGS reversal
                        </p>
                      </div>
                      <span className="os-pill os-pill-neutral">{creditNotes.length} vouchers</span>
                    </div>

                    {creditNotes.length === 0 ? (
                      <div className="py-10 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] space-y-2">
                        <RotateCcw className="w-5 h-5 text-[#839188] mx-auto" />
                        <p className="text-xs font-semibold text-[#1B221E]">No credit notes issued yet</p>
                        <p className="text-[11px] text-[#839188]">
                          Select a posted invoice below to inspect a return and post a credit note.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="hidden md:block os-table-wrap">
                          <table className="os-data-table">
                            <thead>
                              <tr>
                                <th className="text-left">Credit Note</th>
                                <th className="text-left">Original Invoice</th>
                                <th className="text-left">Date</th>
                                <th className="text-left">Reason</th>
                                <th className="text-left">Disposition</th>
                                <th className="text-left">Refund Mode</th>
                                <th className="text-right">Total Refund</th>
                              </tr>
                            </thead>
                            <tbody>
                              {creditNotes.map((cn) => {
                                const restockCount = cn.lines
                                  .filter((l) => l.condition === 'RESTOCK')
                                  .reduce((s, l) => s + l.qty, 0);
                                const damagedCount = cn.lines
                                  .filter((l) => l.condition === 'DAMAGED')
                                  .reduce((s, l) => s + l.qty, 0);
                                return (
                                  <tr key={cn.id}>
                                    <td className="font-mono font-bold text-[#1B221E]">
                                      {cn.creditNoteNumber}
                                      {cn.journalId && (
                                        <span className="block text-[10px] font-normal text-[#839188] truncate max-w-[140px]">
                                          GL: {cn.journalId}
                                        </span>
                                      )}
                                    </td>
                                    <td className="font-mono text-[#525E57]">
                                      {cn.invoiceNumber ?? cn.invoiceId}
                                    </td>
                                    <td className="font-mono text-[11px] text-[#525E57]">
                                      {fmtDateTime(cn.issuedAt)}
                                    </td>
                                    <td className="text-[#1B221E] max-w-[220px] truncate">{cn.reason}</td>
                                    <td>
                                      <div className="flex flex-wrap gap-1">
                                        {restockCount > 0 && (
                                          <span className="os-pill os-pill-success">
                                            <PackageCheck className="w-3 h-3" />
                                            {restockCount} RESTOCK
                                          </span>
                                        )}
                                        {damagedCount > 0 && (
                                          <span className="os-pill os-pill-danger">
                                            <PackageX className="w-3 h-3" />
                                            {damagedCount} DAMAGED
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td>
                                      <span className="os-pill os-pill-neutral">{cn.refundMethod}</span>
                                    </td>
                                    <td className="text-right font-mono font-bold text-[#B44646]">
                                      -{fmtInr(cn.grandTotalPaise)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="md:hidden space-y-3">
                          {creditNotes.map((cn) => (
                            <div key={cn.id} className="os-mobile-order-card">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-xs text-[#1B221E]">
                                  {cn.creditNoteNumber}
                                </span>
                                <span className="font-mono font-bold text-xs text-[#B44646]">
                                  -{fmtInr(cn.grandTotalPaise)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-[#525E57]">
                                <span className="font-mono">Inv: {cn.invoiceNumber ?? cn.invoiceId}</span>
                                <span className="font-mono text-[#839188]">{fmtDateTime(cn.issuedAt)}</span>
                              </div>
                              <p className="text-xs text-[#1B221E]">{cn.reason}</p>
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EFECE5]">
                                <div className="flex flex-wrap gap-1">
                                  {cn.lines.map((l, idx) => (
                                    <span
                                      key={`${l.variantId}-${idx}`}
                                      className={`os-pill ${
                                        l.condition === 'RESTOCK' ? 'os-pill-success' : 'os-pill-danger'
                                      }`}
                                    >
                                      {l.qty}× {l.condition}
                                    </span>
                                  ))}
                                </div>
                                <span className="os-pill os-pill-neutral">{cn.refundMethod}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Returnable Invoices Queue */}
                <div className="os-hardware-card">
                  <div className="os-hardware-inner p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E5E2DA]">
                      <div>
                        <h3 className="font-bold text-sm text-[#1B221E]">Returnable Posted Invoices</h3>
                        <p className="text-xs text-[#525E57] mt-0.5">
                          Only remaining unreturned quantities can be refunded
                        </p>
                      </div>
                      <span className="os-pill os-pill-sage">{returnableInvoiceCount} eligible</span>
                    </div>

                    {invoices.length === 0 ? (
                      <div className="py-10 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] text-xs text-[#839188]">
                        No posted invoices found in the active workspace yet. Complete a sale in Counter POS first.
                      </div>
                    ) : (
                      <>
                        <div className="hidden md:block os-table-wrap">
                          <table className="os-data-table">
                            <thead>
                              <tr>
                                <th className="text-left">Invoice #</th>
                                <th className="text-left">Customer</th>
                                <th className="text-left">Issued</th>
                                <th className="text-right">Remaining Qty</th>
                                <th className="text-right">Invoice Total</th>
                                <th className="text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {invoices.map((inv) => {
                                const rem = inv.lines.reduce((s, l) => s + l.remainingQty, 0);
                                return (
                                  <tr key={inv.id}>
                                    <td className="font-mono font-bold text-[#1B221E]">{inv.invoiceNumber}</td>
                                    <td className="text-[#1B221E] font-medium">{inv.customerName}</td>
                                    <td className="font-mono text-[11px] text-[#525E57]">
                                      {fmtDateTime(inv.issuedAt)}
                                    </td>
                                    <td className="text-right font-mono">
                                      <span
                                        className={`os-pill ${
                                          rem > 0 ? 'os-pill-info' : 'os-pill-neutral'
                                        }`}
                                      >
                                        {rem} unit{rem === 1 ? '' : 's'}
                                      </span>
                                    </td>
                                    <td className="text-right font-mono font-bold text-[#1B221E]">
                                      {fmtInr(inv.grandTotalPaise)}
                                    </td>
                                    <td className="text-right">
                                      <button
                                        type="button"
                                        disabled={rem === 0}
                                        onClick={() => openReturnModal(inv)}
                                        className="os-btn-secondary min-h-[36px] text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>{rem === 0 ? 'Fully Returned' : 'Process Return'}</span>
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="md:hidden space-y-3">
                          {invoices.map((inv) => {
                            const rem = inv.lines.reduce((s, l) => s + l.remainingQty, 0);
                            return (
                              <div key={inv.id} className="os-mobile-order-card">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-xs text-[#1B221E]">
                                    {inv.invoiceNumber}
                                  </span>
                                  <span className="font-mono font-bold text-xs text-[#1B221E]">
                                    {fmtInr(inv.grandTotalPaise)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-[#525E57]">
                                  <span>{inv.customerName}</span>
                                  <span className="font-mono text-[10px] text-[#839188]">
                                    {fmtDateTime(inv.issuedAt)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between pt-1 border-t border-[#EFECE5]">
                                  <span
                                    className={`os-pill ${
                                      rem > 0 ? 'os-pill-info' : 'os-pill-neutral'
                                    }`}
                                  >
                                    {rem} returnable
                                  </span>
                                  <button
                                    type="button"
                                    disabled={rem === 0}
                                    onClick={() => openReturnModal(inv)}
                                    className="os-btn-secondary min-h-[44px] text-xs disabled:opacity-40"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>{rem === 0 ? 'Closed' : 'Return'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: SHIFT CASH CLOSING */}
        {activeTab === 'shifts' && (
          <div className="space-y-6">
            {loadingShifts ? (
              <div className="os-panel p-12 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
                <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
                <span>Loading cash drawer shifts...</span>
              </div>
            ) : shiftsError ? (
              <div className="os-panel p-8 text-center space-y-3">
                <AlertTriangle className="w-6 h-6 text-[#9E6B00] mx-auto" />
                <p className="text-sm font-semibold text-[#1B221E]">
                  {shiftsForbidden ? 'Access Restricted (403)' : 'Unable to Load Shifts'}
                </p>
                <p className="text-xs text-[#525E57] max-w-md mx-auto">{shiftsError}</p>
                {!shiftsForbidden && (
                  <button type="button" onClick={loadShifts} className="os-btn-secondary min-h-[44px] sm:min-h-[36px]">
                    Retry
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Active Shift Drawer Card */}
                <div className="os-hardware-card">
                  <div className="os-hardware-inner p-5">
                    {activeShift ? (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E2DA]">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="os-pill os-pill-success">OPEN SHIFT</span>
                              <span className="font-mono text-[11px] text-[#839188]">{activeShift.id}</span>
                            </div>
                            <h3 className="font-bold text-base text-[#1B221E] mt-1">
                              Active Counter Cash Drawer
                            </h3>
                            <p className="text-xs text-[#525E57] flex items-center gap-1.5 mt-0.5">
                              <Clock className="w-3.5 h-3.5 text-[#839188]" />
                              <span>Opened {fmtDateTime(activeShift.openedAt)}</span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={openCloseShiftModal}
                            className="os-btn-primary min-h-[44px] text-xs"
                          >
                            <Lock className="w-3.5 h-3.5 text-[#FBE5A3]" />
                            <span>Close Shift &amp; Reconcile</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                          <div className="p-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA]">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#839188]">
                              Opening Float
                            </span>
                            <div className="font-mono text-sm sm:text-base font-bold text-[#1B221E] mt-1">
                              {fmtInr(activeShift.openingCashPaise)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA]">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#839188]">
                              + Cash Sales
                            </span>
                            <div className="font-mono text-sm sm:text-base font-bold text-[#266842] mt-1">
                              +{fmtInr(activeShift.cashSalesPaise)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA]">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#839188]">
                              − Cash Expenses
                            </span>
                            <div className="font-mono text-sm sm:text-base font-bold text-[#B44646] mt-1">
                              -{fmtInr(activeShift.cashExpensesPaise)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA]">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#839188]">
                              − Cash Refunds
                            </span>
                            <div className="font-mono text-sm sm:text-base font-bold text-[#B44646] mt-1">
                              -{fmtInr(activeShift.cashRefundsPaise)}
                            </div>
                          </div>
                          <div className="col-span-2 lg:col-span-1 p-3 rounded-lg bg-[#ECF2ED] border border-[#C2D3C6]">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A7360]">
                              Expected in Drawer
                            </span>
                            <div className="font-mono text-base sm:text-lg font-bold text-[#1B221E] mt-1">
                              {fmtInr(activeShift.expectedCashPaise)}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-8 text-center space-y-3">
                        <div className="w-10 h-10 rounded-full bg-[#FAF9F5] border border-[#E5E2DA] flex items-center justify-center mx-auto">
                          <Unlock className="w-5 h-5 text-[#5A7360]" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#1B221E]">No Active Cash Shift</h3>
                          <p className="text-xs text-[#525E57] mt-1 max-w-md mx-auto">
                            Open a counter shift with your starting float to track cash sales, petty expenses, refunds, and end-of-day variance.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenShiftError(null);
                            setOpenShiftModalOpen(true);
                          }}
                          className="os-btn-primary min-h-[44px] text-xs inline-flex"
                        >
                          <Unlock className="w-3.5 h-3.5 text-[#7BD499]" />
                          <span>Open Cash Shift</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Shift History */}
                <div className="os-hardware-card">
                  <div className="os-hardware-inner p-5">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E5E2DA]">
                      <div>
                        <h3 className="font-bold text-sm text-[#1B221E]">Shift Reconciliation History</h3>
                        <p className="text-xs text-[#525E57] mt-0.5">
                          Expected = Opening Float + Cash Sales − Cash Expenses − Cash Refunds
                        </p>
                      </div>
                      <span className="os-pill os-pill-neutral">{shifts.length} shifts</span>
                    </div>

                    {shifts.length === 0 ? (
                      <div className="py-10 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] text-xs text-[#839188]">
                        No shifts recorded yet for this location.
                      </div>
                    ) : (
                      <>
                        <div className="hidden md:block os-table-wrap">
                          <table className="os-data-table">
                            <thead>
                              <tr>
                                <th className="text-left">Status</th>
                                <th className="text-left">Opened</th>
                                <th className="text-left">Closed</th>
                                <th className="text-right">Opening</th>
                                <th className="text-right">Expected</th>
                                <th className="text-right">Counted</th>
                                <th className="text-right">Variance</th>
                                <th className="text-left">Note</th>
                              </tr>
                            </thead>
                            <tbody>
                              {shifts.map((s) => {
                                const v = s.variancePaise ?? 0;
                                return (
                                  <tr key={s.id}>
                                    <td>
                                      <span
                                        className={`os-pill ${
                                          s.status === 'OPEN' ? 'os-pill-success' : 'os-pill-neutral'
                                        }`}
                                      >
                                        {s.status}
                                      </span>
                                    </td>
                                    <td className="font-mono text-[11px] text-[#525E57]">
                                      {fmtDateTime(s.openedAt)}
                                    </td>
                                    <td className="font-mono text-[11px] text-[#525E57]">
                                      {fmtDateTime(s.closedAt)}
                                    </td>
                                    <td className="text-right font-mono">{fmtInr(s.openingCashPaise)}</td>
                                    <td className="text-right font-mono font-semibold text-[#1B221E]">
                                      {fmtInr(s.expectedCashPaise)}
                                    </td>
                                    <td className="text-right font-mono">
                                      {s.countedCashPaise !== null ? fmtInr(s.countedCashPaise) : '—'}
                                    </td>
                                    <td className="text-right font-mono">
                                      {s.variancePaise !== null ? (
                                        <span
                                          className={`os-pill ${
                                            v === 0
                                              ? 'os-pill-success'
                                              : v < 0
                                                ? 'os-pill-danger'
                                                : 'os-pill-warning'
                                          }`}
                                        >
                                          {v > 0 ? `+${fmtInr(v)}` : fmtInr(v)}
                                        </span>
                                      ) : (
                                        '—'
                                      )}
                                    </td>
                                    <td className="text-[11px] text-[#525E57] max-w-[180px] truncate">
                                      {s.varianceReason || (s.status === 'CLOSED' && v === 0 ? 'Exact match' : '—')}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="md:hidden space-y-3">
                          {shifts.map((s) => {
                            const v = s.variancePaise ?? 0;
                            return (
                              <div key={s.id} className="os-mobile-order-card">
                                <div className="flex items-center justify-between">
                                  <span
                                    className={`os-pill ${
                                      s.status === 'OPEN' ? 'os-pill-success' : 'os-pill-neutral'
                                    }`}
                                  >
                                    {s.status}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#839188]">
                                    {fmtDateTime(s.openedAt)}
                                  </span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 bg-[#FAF9F5] p-2.5 rounded-lg border border-[#E5E2DA] text-center text-xs">
                                  <div>
                                    <span className="text-[10px] uppercase font-bold text-[#839188] block">
                                      Opening
                                    </span>
                                    <span className="font-mono text-[#525E57]">
                                      {fmtInr(s.openingCashPaise)}
                                    </span>
                                  </div>
                                  <div className="border-x border-[#E5E2DA]">
                                    <span className="text-[10px] uppercase font-bold text-[#839188] block">
                                      Expected
                                    </span>
                                    <span className="font-mono font-bold text-[#1B221E]">
                                      {fmtInr(s.expectedCashPaise)}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] uppercase font-bold text-[#839188] block">
                                      Variance
                                    </span>
                                    <span
                                      className={`font-mono font-bold ${
                                        s.variancePaise === null
                                          ? 'text-[#839188]'
                                          : v === 0
                                            ? 'text-[#266842]'
                                            : v < 0
                                              ? 'text-[#B44646]'
                                              : 'text-[#9E6B00]'
                                      }`}
                                    >
                                      {s.variancePaise !== null
                                        ? v > 0
                                          ? `+${fmtInr(v)}`
                                          : fmtInr(v)
                                        : '—'}
                                    </span>
                                  </div>
                                </div>
                                {s.varianceReason && (
                                  <p className="text-[11px] text-[#525E57]">{s.varianceReason}</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ISSUE CREDIT NOTE MODAL */}
      {returnModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingReturn) setReturnModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmitReturn}
            className="bg-white border border-[#E5E2DA] rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between p-5 border-b border-[#E5E2DA]">
              <div>
                <span className="os-pill os-pill-sage mb-1">SALES RETURN &amp; CREDIT NOTE</span>
                <h2 id="return-modal-title" className="text-base font-bold text-[#1B221E]">
                  Issue Credit Note
                </h2>
                <p className="text-xs text-[#525E57] mt-0.5">
                  Server calculates exact proportional taxable, GST, and COGS reversals.
                </p>
              </div>
              <button
                type="button"
                disabled={submittingReturn}
                onClick={() => setReturnModalOpen(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center text-[#839188] hover:text-[#1B221E] hover:bg-[#FAF9F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
              {returnFormError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF2F2] border border-[#F6CECE] text-[#B44646]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{returnFormError}</span>
                </div>
              )}

              <div>
                <label htmlFor="return-invoice-select" className="block font-semibold text-[#1B221E] mb-1.5">
                  Original Posted Invoice
                </label>
                <select
                  id="return-invoice-select"
                  value={selectedInvoiceId}
                  onChange={(e) => handleInvoiceSelection(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#1B221E] font-medium focus:outline-none focus:border-[#5A7360]"
                >
                  {invoices.map((inv) => {
                    const rem = inv.lines.reduce((s, l) => s + l.remainingQty, 0);
                    return (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} — {inv.customerName} ({fmtInr(inv.grandTotalPaise)} • {rem} left)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Invoice Line Items */}
              {selectedInvoice && (
                <div className="space-y-2">
                  <div className="font-semibold text-[#1B221E]">Select Return Lines &amp; Condition</div>
                  {selectedInvoice.lines.map((line) => {
                    const draft = draftLines[line.variantId] ?? {
                      variantId: line.variantId,
                      qty: 0,
                      condition: 'RESTOCK' as const,
                    };
                    const exhausted = line.remainingQty <= 0;
                    return (
                      <div
                        key={line.variantId}
                        className={`p-3 rounded-xl border transition-colors ${
                          draft.qty > 0
                            ? 'bg-[#ECF2ED]/40 border-[#5A7360]'
                            : 'bg-[#FAF9F5] border-[#E5E2DA]'
                        } ${exhausted ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1B221E] truncate">
                              {line.name ?? line.sku ?? line.variantId}
                            </div>
                            <div className="font-mono text-[10.5px] text-[#839188] mt-0.5">
                              {line.sku ? `${line.sku} • ` : ''}
                              Sold {line.soldQty} • Returned {line.returnedQty} • Max {line.remainingQty} •{' '}
                              {fmtInr(line.unitPricePaise)}/unit
                            </div>
                          </div>
                        </div>

                        {!exhausted && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Decrease return qty for ${line.name ?? line.variantId}`}
                                onClick={() => updateDraftLine(line.variantId, { qty: draft.qty - 1 }, line.remainingQty)}
                                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg bg-white border border-[#E5E2DA] flex items-center justify-center hover:bg-[#F0ECE4]"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono font-bold text-sm text-[#1B221E]">
                                {draft.qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase return qty for ${line.name ?? line.variantId}`}
                                onClick={() => updateDraftLine(line.variantId, { qty: draft.qty + 1 }, line.remainingQty)}
                                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg bg-white border border-[#E5E2DA] flex items-center justify-center hover:bg-[#F0ECE4]"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateDraftLine(line.variantId, { condition: 'RESTOCK' }, line.remainingQty)}
                                className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors ${
                                  draft.condition === 'RESTOCK'
                                    ? 'bg-[#ECF7F0] border-[#266842] text-[#266842]'
                                    : 'bg-white border-[#E5E2DA] text-[#525E57]'
                                }`}
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                                <span>Restock</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateDraftLine(line.variantId, { condition: 'DAMAGED' }, line.remainingQty)}
                                className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border font-semibold flex items-center gap-1.5 transition-colors ${
                                  draft.condition === 'DAMAGED'
                                    ? 'bg-[#FDF2F2] border-[#B44646] text-[#B44646]'
                                    : 'bg-white border-[#E5E2DA] text-[#525E57]'
                                }`}
                              >
                                <PackageX className="w-3.5 h-3.5" />
                                <span>Damaged</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <p className="text-[11px] text-[#525E57]">
                    <strong>Restock</strong> adds units back to sellable stock and reverses COGS.{' '}
                    <strong>Damaged</strong> logs the return without incrementing sellable inventory.
                  </p>
                </div>
              )}

              {/* Refund Method */}
              <div>
                <div className="font-semibold text-[#1B221E] mb-1.5">Refund Tender Method</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'CASH' as const, label: 'Cash', icon: <Banknote className="w-4 h-4" /> },
                    { id: 'UPI' as const, label: 'UPI', icon: <QrCode className="w-4 h-4" /> },
                    { id: 'CARD' as const, label: 'Card', icon: <CreditCard className="w-4 h-4" /> },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setRefundMethod(m.id)}
                      className={`min-h-[44px] rounded-lg border font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        refundMethod === m.id
                          ? 'bg-[#171E1A] text-white border-[#171E1A]'
                          : 'bg-[#FAF9F5] text-[#1B221E] border-[#E5E2DA] hover:bg-[#F0ECE4]'
                      }`}
                    >
                      {m.icon}
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Reason */}
              <div>
                <label htmlFor="return-reason-input" className="block font-semibold text-[#1B221E] mb-1.5">
                  Return Reason (Audit Log)
                </label>
                <input
                  id="return-reason-input"
                  type="text"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="e.g., Size exchange — sleeve fit tight, or zipper defect on inspection"
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                />
              </div>

              {/* Estimate Box */}
              <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E2DA] flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#839188]">
                    Selected Lines Estimate
                  </div>
                  <div className="text-[11px] text-[#525E57]">
                    Exact proportional GST split computed server-side
                  </div>
                </div>
                <div className="font-mono text-base font-bold text-[#1B221E]">
                  {fmtInr(estimatedRefundPaise)}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#E5E2DA] bg-[#FAF9F5] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submittingReturn}
                onClick={() => setReturnModalOpen(false)}
                className="os-btn-secondary min-h-[44px] text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReturn || selectedReturnLines.length === 0}
                className="os-btn-primary min-h-[44px] text-xs disabled:opacity-50"
              >
                {submittingReturn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Posting Reversal...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#7BD499]" />
                    <span>Post Credit Note</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* OPEN SHIFT MODAL */}
      {openShiftModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="open-shift-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingOpenShift) setOpenShiftModalOpen(false);
          }}
        >
          <form
            onSubmit={handleOpenShift}
            className="bg-white border border-[#E5E2DA] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="flex items-start justify-between p-5 border-b border-[#E5E2DA]">
              <div>
                <span className="os-pill os-pill-sage mb-1">COUNTER DRAWER</span>
                <h2 id="open-shift-modal-title" className="text-base font-bold text-[#1B221E]">
                  Open Cash Shift
                </h2>
              </div>
              <button
                type="button"
                disabled={submittingOpenShift}
                onClick={() => setOpenShiftModalOpen(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center text-[#839188] hover:text-[#1B221E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {openShiftError && (
                <div role="alert" className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F6CECE] text-[#B44646]">
                  {openShiftError}
                </div>
              )}
              <div>
                <label htmlFor="opening-cash-input" className="block font-semibold text-[#1B221E] mb-1.5">
                  Opening Cash Float (₹)
                </label>
                <input
                  id="opening-cash-input"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={openingCashRupees}
                  onChange={(e) => setOpeningCashRupees(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] font-mono text-base font-bold text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                />
                <p className="text-[11px] text-[#525E57] mt-1.5">
                  Count small bills and coins placed in the register before the first sale.
                </p>
              </div>
            </div>

            <div className="p-4 border-t border-[#E5E2DA] bg-[#FAF9F5] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submittingOpenShift}
                onClick={() => setOpenShiftModalOpen(false)}
                className="os-btn-secondary min-h-[44px] text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingOpenShift}
                className="os-btn-primary min-h-[44px] text-xs disabled:opacity-50"
              >
                {submittingOpenShift ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-[#7BD499]" />
                )}
                <span>Start Shift</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CLOSE SHIFT MODAL */}
      {closeShiftModalOpen && activeShift && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-shift-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingCloseShift) setCloseShiftModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCloseShift}
            className="bg-white border border-[#E5E2DA] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="flex items-start justify-between p-5 border-b border-[#E5E2DA]">
              <div>
                <span className="os-pill os-pill-warning mb-1">END OF SHIFT RECONCILIATION</span>
                <h2 id="close-shift-modal-title" className="text-base font-bold text-[#1B221E]">
                  Close Cash Shift
                </h2>
              </div>
              <button
                type="button"
                disabled={submittingCloseShift}
                onClick={() => setCloseShiftModalOpen(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center text-[#839188] hover:text-[#1B221E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {closeShiftError && (
                <div role="alert" className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F6CECE] text-[#B44646]">
                  {closeShiftError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E2DA] space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between text-[#525E57]">
                  <span>Opening Float</span>
                  <span>{fmtInr(activeShift.openingCashPaise)}</span>
                </div>
                <div className="flex justify-between text-[#266842]">
                  <span>+ Cash Sales</span>
                  <span>+{fmtInr(activeShift.cashSalesPaise)}</span>
                </div>
                <div className="flex justify-between text-[#B44646]">
                  <span>− Cash Expenses</span>
                  <span>-{fmtInr(activeShift.cashExpensesPaise)}</span>
                </div>
                <div className="flex justify-between text-[#B44646]">
                  <span>− Cash Refunds</span>
                  <span>-{fmtInr(activeShift.cashRefundsPaise)}</span>
                </div>
                <div className="flex justify-between font-bold text-xs text-[#1B221E] pt-1.5 border-t border-[#E5E2DA]">
                  <span>Expected Drawer Cash</span>
                  <span>{fmtInr(activeShift.expectedCashPaise)}</span>
                </div>
              </div>

              <div>
                <label htmlFor="counted-cash-input" className="block font-semibold text-[#1B221E] mb-1.5">
                  Physical Counted Cash (₹)
                </label>
                <input
                  id="counted-cash-input"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={countedCashRupees}
                  onChange={(e) => setCountedCashRupees(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] font-mono text-base font-bold text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                />
              </div>

              {previewVariancePaise !== null && (
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between font-mono text-xs ${
                    previewVariancePaise === 0
                      ? 'bg-[#ECF7F0] border-[#BEE3CD] text-[#266842]'
                      : previewVariancePaise < 0
                        ? 'bg-[#FDF2F2] border-[#F6CECE] text-[#B44646]'
                        : 'bg-[#FFF9EB] border-[#FBE5A3] text-[#9E6B00]'
                  }`}
                >
                  <span className="font-sans font-semibold">Drawer Variance</span>
                  <span className="font-bold">
                    {previewVariancePaise > 0
                      ? `+${fmtInr(previewVariancePaise)} (Over)`
                      : previewVariancePaise < 0
                        ? `${fmtInr(previewVariancePaise)} (Short)`
                        : '₹0.00 (Balanced)'}
                  </span>
                </div>
              )}

              <div>
                <label htmlFor="variance-reason-input" className="block font-semibold text-[#1B221E] mb-1.5">
                  Variance Reason {previewVariancePaise !== 0 && previewVariancePaise !== null ? '(Required)' : '(Optional)'}
                </label>
                <input
                  id="variance-reason-input"
                  type="text"
                  value={varianceReason}
                  onChange={(e) => setVarianceReason(e.target.value)}
                  placeholder="e.g., Rounding difference on cash change, courier tip paid"
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] text-[#1B221E] focus:outline-none focus:border-[#5A7360]"
                />
              </div>
            </div>

            <div className="p-4 border-t border-[#E5E2DA] bg-[#FAF9F5] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submittingCloseShift}
                onClick={() => setCloseShiftModalOpen(false)}
                className="os-btn-secondary min-h-[44px] text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingCloseShift}
                className="os-btn-primary min-h-[44px] text-xs disabled:opacity-50"
              >
                {submittingCloseShift ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#FBE5A3]" />
                )}
                <span>Close &amp; Lock Shift</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </OsShell>
  );
}
