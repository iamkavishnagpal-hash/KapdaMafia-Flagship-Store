'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { OsShell } from '@/components/os-shell';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  QrCode,
  CreditCard,
  Banknote,
  Receipt,
  X,
} from 'lucide-react';

interface CatalogItem {
  variantId: string;
  brandLabel: string;
  category: string;
  itemName: string;
  variantLabel: string;
  sku: string;
  barcode: string | null;
  hsnSac: string;
  gstRateBps: number;
  taxMode: 'INCLUSIVE' | 'EXCLUSIVE';
  unitPricePaise: number;
  availableQty: number;
}

interface CartLine {
  item: CatalogItem;
  qty: number;
  discountRupees: string;
}

interface QuoteTotals {
  grossSubtotalPaise: number;
  totalDiscountPaise: number;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  taxBreakdown: Array<{
    gstRateBps: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    taxTotalPaise: number;
  }>;
  lines: Array<{
    variantId: string;
    sku: string;
    name: string;
    hsnSac: string;
    qty: number;
    unitPricePaise: number;
    taxableValuePaise: number;
    gstRateBps: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    taxTotalPaise: number;
    lineTotalPaise: number;
  }>;
}

interface QuoteResponse {
  quoteId: string;
  expiresAt: string;
  totals: QuoteTotals;
}

interface PostedReceipt {
  replayed: boolean;
  invoiceNumber: string;
  fiscalYear: string;
  issuedAt: string;
  businessName: string;
  businessGstin: string | null;
  locationName: string;
  customerName: string;
  customerPhone: string | null;
  journalId: string;
  totals: QuoteTotals;
  payments: Array<{ method: string; evidenceType: string; amountPaise: number; reference: string | null }>;
}

function fmtInr(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const r = Math.floor(abs / 100);
  const p = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}₹${r.toLocaleString('en-IN')}.${p}`;
}

export default function PosPage() {
  const searchRef = useRef<HTMLInputElement>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [supplyType, setSupplyType] = useState<'INTRA_STATE' | 'INTER_STATE'>('INTRA_STATE');
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PostedReceipt | null>(null);
  const [idemKey, setIdemKey] = useState(() => `pos_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  const loadCatalog = useCallback(async (q?: string) => {
    setLoadingCatalog(true);
    try {
      const url = q ? `/api/business/v1/catalog?q=${encodeURIComponent(q)}` : '/api/business/v1/catalog';
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setCatalog(data.items || []);
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape' && receipt) {
        setReceipt(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt]);

  // Fetch authoritative server quote whenever cart or supplyType changes
  useEffect(() => {
    if (cart.length === 0) {
      setQuote(null);
      return;
    }
    const timer = setTimeout(async () => {
      setQuoting(true);
      setError(null);
      try {
        const lines = cart.map((c) => ({
          variantId: c.item.variantId,
          qty: c.qty,
          discountPaise: Math.max(0, Math.round((Number(c.discountRupees) || 0) * 100)),
        }));
        const res = await fetch('/api/business/v1/pos/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lines, supplyType }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Failed to compute server quote');
          setQuote(null);
        } else {
          setQuote(data as QuoteResponse);
        }
      } catch {
        setError('Unable to reach pricing server');
      } finally {
        setQuoting(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [cart, supplyType]);

  const addToCart = (item: CatalogItem) => {
    setError(null);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.variantId === item.variantId);
      if (idx >= 0) {
        const nextQty = prev[idx].qty + 1;
        if (nextQty > item.availableQty) {
          setError(`Only ${item.availableQty} available for ${item.sku}`);
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: nextQty };
        return copy;
      }
      if (item.availableQty <= 0) {
        setError(`${item.sku} is out of stock`);
        return prev;
      }
      return [...prev, { item, qty: 1, discountRupees: '' }];
    });
  };

  const updateQty = (variantId: string, delta: number) => {
    setError(null);
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.item.variantId !== variantId) return c;
          const next = c.qty + delta;
          if (next > c.item.availableQty) {
            setError(`Only ${c.item.availableQty} available for ${c.item.sku}`);
            return c;
          }
          return { ...c, qty: next };
        })
        .filter((c) => c.qty > 0)
    );
  };

  const removeLine = (variantId: string) => {
    setCart((prev) => prev.filter((c) => c.item.variantId !== variantId));
  };

  const handleCheckout = async () => {
    if (!quote || cart.length === 0) return;
    setPosting(true);
    setError(null);
    try {
      const lines = cart.map((c) => ({
        variantId: c.item.variantId,
        qty: c.qty,
        discountPaise: Math.max(0, Math.round((Number(c.discountRupees) || 0) * 100)),
      }));
      const res = await fetch('/api/business/v1/pos/sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idemKey,
          quoteId: quote.quoteId,
          lines,
          supplyType,
          customerName: customerName.trim() || 'Walk-in Customer',
          customerPhone: customerPhone.trim() || undefined,
          payments: [
            {
              method: paymentMethod,
              amountPaise: quote.totals.grandTotalPaise,
              reference: paymentRef.trim() || undefined,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sale failed to post');
        return;
      }
      setReceipt(data as PostedReceipt);
      setCart([]);
      setQuote(null);
      setPaymentRef('');
      setCustomerPhone('');
      setIdemKey(`pos_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
      await loadCatalog(search);
    } catch {
      setError('Network error posting sale. You may safely retry with the same cart.');
    } finally {
      setPosting(false);
    }
  };

  const filtered = catalog.filter((i) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      i.sku.toLowerCase().includes(q) ||
      i.itemName.toLowerCase().includes(q) ||
      i.variantLabel.toLowerCase().includes(q) ||
      i.brandLabel.toLowerCase().includes(q) ||
      (i.barcode?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <OsShell
      title="Counter POS Terminal"
      subtitle="Server-priced GST quotes, atomic stock deduction, FY invoice sequence, and balanced double-entry posting."
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSupplyType((s) => (s === 'INTRA_STATE' ? 'INTER_STATE' : 'INTRA_STATE'))}
            className="os-btn-secondary text-xs"
          >
            {supplyType === 'INTRA_STATE' ? 'Intra-State (CGST+SGST)' : 'Inter-State (IGST)'}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl mx-auto">
        {/* Left: Catalog Grid */}
        <div className="lg:col-span-7 xl:col-span-8 os-hardware-card flex flex-col min-h-[520px]">
          <div className="os-hardware-inner p-4 flex flex-col h-full">
            <div className="flex items-center gap-3 mb-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#839188]" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Scan barcode or search SKU / product name (F2)..."
                  className="w-full h-11 pl-10 pr-3 text-xs bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg focus:outline-none focus:border-[#5A7360] text-[#1B221E] font-medium"
                />
              </div>
              <span className="hidden sm:inline-flex text-[11px] font-mono text-[#839188] px-2.5 py-2 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA]">
                {filtered.length} SKUs
              </span>
            </div>

            {loadingCatalog ? (
              <div className="flex-1 flex items-center justify-center text-xs font-mono text-[#839188] gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
                <span>Loading workspace catalog...</span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-[#839188]">
                No matching SKUs found in active workspace.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto flex-1 pr-0.5">
                {filtered.map((item) => {
                  const out = item.availableQty <= 0;
                  return (
                    <button
                      key={item.variantId}
                      type="button"
                      disabled={out}
                      onClick={() => addToCart(item)}
                      className={`text-left p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E5E2DA] flex flex-col justify-between transition-all min-h-[126px] ${
                        out
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:border-[#5A7360] hover:bg-white cursor-pointer active:scale-[0.98]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono text-[#839188] truncate">{item.sku}</span>
                          <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-white border border-[#E5E2DA] text-[#525E57]">
                            {item.gstRateBps / 100}% GST
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-[#1B221E] mt-1 line-clamp-2">
                          {item.itemName}
                        </h4>
                        <p className="text-[11px] text-[#525E57] mt-0.5">{item.variantLabel}</p>
                      </div>
                      <div className="mt-3 pt-2 border-t border-[#E5E2DA]/70 flex items-center justify-between">
                        <span className="text-sm font-bold font-mono text-[#1B221E]">
                          {fmtInr(item.unitPricePaise)}
                        </span>
                        <span
                          className={`os-pill text-[9.5px] ${
                            out
                              ? 'os-pill-danger'
                              : item.availableQty <= 4
                              ? 'os-pill-warning'
                              : 'os-pill-success'
                          }`}
                        >
                          {out ? 'OUT' : `${item.availableQty} AVAIL`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Register & Server Quote */}
        <div className="lg:col-span-5 xl:col-span-4 os-hardware-card flex flex-col">
          <div className="os-hardware-inner p-4 flex flex-col justify-between h-full space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[#E5E2DA]">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#5A7360]" />
                  <span className="font-bold text-xs uppercase tracking-wider text-[#1B221E]">
                    Active Register
                  </span>
                </div>
                <span className="os-pill os-pill-sage text-[10px]">
                  {quoting ? 'QUOTING...' : quote ? 'QUOTE LOCKED' : 'READY'}
                </span>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[#FDF2F2] border border-[#F6CECE] text-[#B44646] text-[11px]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Customer Details */}
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name"
                  className="h-9 px-2.5 text-xs bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg text-[#1B221E]"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="h-9 px-2.5 text-xs bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg text-[#1B221E]"
                />
              </div>

              {/* Cart Lines */}
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
                {cart.length === 0 ? (
                  <div className="p-6 text-center rounded-lg bg-[#FAF9F5] border border-dashed border-[#D2CEBF] text-xs text-[#839188]">
                    Select a SKU from the left to begin a bill.
                  </div>
                ) : (
                  cart.map((c) => (
                    <div key={c.item.variantId} className="p-2.5 rounded-lg bg-[#FAF9F5] border border-[#E5E2DA] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1B221E] truncate">
                            {c.item.itemName}
                          </div>
                          <div className="text-[10px] font-mono text-[#839188]">
                            {c.item.sku} • {c.item.gstRateBps / 100}% GST
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(c.item.variantId)}
                          aria-label={`Remove ${c.item.sku}`}
                          className="p-1 text-[#839188] hover:text-[#B44646]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.variantId, -1)}
                            className="w-7 h-7 rounded bg-white border border-[#E5E2DA] flex items-center justify-center hover:bg-[#F0ECE4]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs font-bold">{c.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.variantId, 1)}
                            className="w-7 h-7 rounded bg-white border border-[#E5E2DA] flex items-center justify-center hover:bg-[#F0ECE4]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={c.discountRupees}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCart((prev) =>
                              prev.map((row) =>
                                row.item.variantId === c.item.variantId ? { ...row, discountRupees: val } : row
                              )
                            );
                          }}
                          placeholder="Disc ₹"
                          className="w-20 h-7 px-2 text-[11px] font-mono bg-white border border-[#E5E2DA] rounded text-right"
                        />
                        <span className="font-mono text-xs font-bold text-[#1B221E]">
                          {fmtInr(c.item.unitPricePaise * c.qty)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Totals & Tender */}
            <div className="border-t border-[#E5E2DA] pt-3 space-y-2.5 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between text-[#525E57]">
                  <span>Taxable Subtotal</span>
                  <span className="font-mono text-[#1B221E]">{fmtInr(quote?.totals.taxableTotalPaise ?? 0)}</span>
                </div>
                {supplyType === 'INTRA_STATE' ? (
                  <>
                    <div className="flex justify-between text-[#525E57]">
                      <span>CGST</span>
                      <span className="font-mono">{fmtInr(quote?.totals.cgstTotalPaise ?? 0)}</span>
                    </div>
                    <div className="flex justify-between text-[#525E57]">
                      <span>SGST</span>
                      <span className="font-mono">{fmtInr(quote?.totals.sgstTotalPaise ?? 0)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-[#525E57]">
                    <span>IGST</span>
                    <span className="font-mono">{fmtInr(quote?.totals.igstTotalPaise ?? 0)}</span>
                  </div>
                )}
                {(quote?.totals.roundOffPaise ?? 0) !== 0 && (
                  <div className="flex justify-between text-[#839188]">
                    <span>Round-Off</span>
                    <span className="font-mono">{fmtInr(quote?.totals.roundOffPaise ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-[#1B221E] pt-2 border-t border-[#E5E2DA]">
                  <span>Payable Total</span>
                  <span className="font-mono text-lg">{fmtInr(quote?.totals.grandTotalPaise ?? 0)}</span>
                </div>
              </div>

              {/* Payment Mode */}
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'CASH' as const, label: 'Cash', icon: <Banknote className="w-3.5 h-3.5" /> },
                  { id: 'UPI' as const, label: 'UPI', icon: <QrCode className="w-3.5 h-3.5" /> },
                  { id: 'CARD' as const, label: 'Card', icon: <CreditCard className="w-3.5 h-3.5" /> },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors ${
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

              {paymentMethod !== 'CASH' && (
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder={`${paymentMethod} UTR / Approval Ref (manual record)`}
                  className="w-full h-9 px-2.5 text-[11px] font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              )}

              <button
                type="button"
                disabled={!quote || posting || quoting}
                onClick={handleCheckout}
                className="os-btn-primary w-full h-11 text-sm font-semibold disabled:opacity-50"
              >
                {posting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Posting Atomic Sale...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#7BD499]" />
                    <span>Post Sale &amp; Issue Invoice</span>
                  </>
                )}
              </button>

              <p className="text-[10px] font-mono text-[#839188] text-center">
                Idempotency Key: {idemKey.slice(0, 20)}...
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Posted Invoice Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E2DA] rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-[#E5E2DA] pb-3">
              <div>
                <span className="os-pill os-pill-success text-[10px] mb-1">
                  {receipt.replayed ? 'IDEMPOTENT REPLAY' : 'POSTED & BALANCED'}
                </span>
                <h3 className="text-base font-bold text-[#1B221E]">{receipt.businessName}</h3>
                <p className="text-[11px] text-[#525E57] font-mono">
                  {receipt.invoiceNumber} • {receipt.locationName}
                </p>
                {receipt.businessGstin && (
                  <p className="text-[10px] text-[#839188] font-mono">GSTIN: {receipt.businessGstin}</p>
                )}
              </div>
              <button onClick={() => setReceipt(null)} className="p-1.5 text-[#839188] hover:text-[#1B221E]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs space-y-1.5">
              <div className="flex justify-between text-[#525E57]">
                <span>Customer</span>
                <span className="font-semibold text-[#1B221E]">{receipt.customerName}</span>
              </div>
              <div className="flex justify-between text-[#525E57]">
                <span>Date</span>
                <span className="font-mono">{new Date(receipt.issuedAt).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="border-y border-[#E5E2DA] py-2.5 space-y-1.5 text-xs">
              {receipt.totals.lines.map((l) => (
                <div key={l.variantId} className="flex justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-[#1B221E] truncate">{l.name}</div>
                    <div className="text-[10px] font-mono text-[#839188]">
                      {l.qty} × {fmtInr(l.unitPricePaise)} • HSN {l.hsnSac} • {l.gstRateBps / 100}% GST
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[#1B221E]">{fmtInr(l.lineTotalPaise)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#525E57]">
                <span>Taxable Value</span>
                <span className="font-mono">{fmtInr(receipt.totals.taxableTotalPaise)}</span>
              </div>
              <div className="flex justify-between text-[#525E57]">
                <span>GST Total</span>
                <span className="font-mono">{fmtInr(receipt.totals.taxTotalPaise)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-[#1B221E] pt-1.5 border-t border-[#EFECE5]">
                <span>Grand Total</span>
                <span className="font-mono">{fmtInr(receipt.totals.grandTotalPaise)}</span>
              </div>
            </div>

            <div className="bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg p-2.5 text-[10.5px] font-mono text-[#525E57] space-y-0.5">
              <div>
                Tender: {receipt.payments.map((p) => `${p.method} ${fmtInr(p.amountPaise)} (${p.evidenceType})`).join(', ')}
              </div>
              <div className="truncate">GL Journal: {receipt.journalId}</div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button onClick={() => window.print()} className="os-btn-secondary flex-1">
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
              <button onClick={() => setReceipt(null)} className="os-btn-primary flex-1">
                New Bill
              </button>
            </div>
          </div>
        </div>
      )}
    </OsShell>
  );
}
