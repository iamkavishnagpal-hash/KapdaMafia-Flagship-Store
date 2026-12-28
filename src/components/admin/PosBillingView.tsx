'use client';

import { useMemo, useState } from 'react';
import { Search, Plus, Trash2, Printer, UserPlus, Camera } from 'lucide-react';
import { computeGstBill } from '@/lib/os-db/gst';
import type {
  BusinessProfileSettings,
  DocType,
  OsInvoice,
  OsParty,
  OsProduct,
  PaymentMode,
} from '@/lib/os-db/types';
import InvoicePrintModal from './InvoicePrintModal';
import BarcodeScannerModal from './BarcodeScannerModal';

interface CartLine {
  product: OsProduct;
  size: string;
  qty: number;
  unit_price: number;
  discount_pct: number;
}

export default function PosBillingView({
  products,
  parties,
  profile,
  onRefresh,
}: {
  products: OsProduct[];
  parties: OsParty[];
  profile: BusinessProfileSettings;
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [docType, setDocType] = useState<DocType>('tax_invoice');
  const [partyId, setPartyId] = useState<string>('party_walkin');
  const [customName, setCustomName] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [isInterstate, setIsInterstate] = useState(false);
  const [extraDiscount, setExtraDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [createdInv, setCreatedInv] = useState<OsInvoice | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [newParty, setNewParty] = useState({ name: '', phone: '', gstin: '', state_code: '06' });

  const selectedParty = parties.find((p) => p.id === partyId);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status === 'archived') return false;
      if (category !== 'all' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, search, category]);

  function addToBill(product: OsProduct, size: string) {
    setError('');
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.product.id === product.id && l.size === size);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...prev, { product, size, qty: 1, unit_price: product.price, discount_pct: 0 }];
    });
  }

  function handleBarcodeScan(rawCode: string) {
    const q = rawCode.trim().toLowerCase();
    if (!q) return;
    const match = products.find(
      (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q || p.id.toLowerCase() === q
    );
    if (!match) {
      setError(`No product found for barcode/SKU: ${rawCode}`);
      return;
    }
    const availableSizes = Object.entries(match.stock || {}).filter(([, c]) => c > 0);
    const chosenSize = availableSizes[0]?.[0] || Object.keys(match.stock || {})[0] || 'M';
    addToBill(match, chosenSize);
    setSearch('');
  }

  const bill = useMemo(
    () =>
      computeGstBill(
        cart.map((c) => ({
          product_id: c.product.id,
          sku: c.product.sku,
          name: c.product.name,
          size: c.size,
          hsn_code: c.product.hsn_code,
          qty: c.qty,
          unit_price: c.unit_price,
          mrp: c.product.mrp,
          discount_pct: c.discount_pct,
          gst_rate: docType === 'bill_of_supply' ? 0 : c.product.gst_rate,
        })),
        { isInterstate, extraDiscount, taxInclusive: true }
      ),
    [cart, isInterstate, extraDiscount, docType]
  );

  async function handleQuickParty(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/parties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newParty, type: 'customer' }),
    });
    const data = await res.json();
    if (res.ok && data.party) {
      await onRefresh();
      setPartyId(data.party.id);
      if (data.party.state_code && data.party.state_code !== profile.state_code) {
        setIsInterstate(true);
      }
      setQuickPartyOpen(false);
      setNewParty({ name: '', phone: '', gstin: '', state_code: '06' });
    }
  }

  async function handleGenerateBill() {
    if (cart.length === 0) {
      setError('Add at least one item to generate a bill.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const effectivePaid =
        paymentMode === 'credit'
          ? 0
          : paidAmount !== ''
          ? Number(paidAmount)
          : bill.grand_total;

      const res = await fetch('/api/admin/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'pos',
          doc_type: docType,
          party_id: selectedParty?.id || null,
          customer_name: customName.trim() || selectedParty?.name || 'Walk-in Retail Customer',
          customer_phone: customPhone.trim() || selectedParty?.phone || '',
          customer_gstin: selectedParty?.gstin || '',
          place_of_supply: isInterstate ? 'Interstate (IGST)' : `${profile.state_code}-${profile.state_name}`,
          is_interstate: isInterstate,
          lines: cart.map((c) => ({
            product_id: c.product.id,
            sku: c.product.sku,
            name: c.product.name,
            size: c.size,
            hsn_code: c.product.hsn_code,
            qty: c.qty,
            unit_price: c.unit_price,
            mrp: c.product.mrp,
            discount_pct: c.discount_pct,
            gst_rate: docType === 'bill_of_supply' ? 0 : c.product.gst_rate,
          })),
          extra_discount: extraDiscount,
          paid_amount: effectivePaid,
          payment_mode: paymentMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Billing failed');
      setCreatedInv(data.invoice);
      setCart([]);
      setExtraDiscount(0);
      setPaidAmount('');
      setCustomName('');
      setCustomPhone('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Billing failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] gap-5 items-start">
      {/* Left: Product Picker */}
      <div className="space-y-4">
        <div className="bg-[#111114] border border-[#232329] p-3 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) {
                    e.preventDefault();
                    handleBarcodeScan(search);
                  }
                }}
                placeholder="Scan barcode (press Enter) or search name / SKU…"
                className="w-full bg-[#09090b] border border-[#27272a] pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#dc2626]"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="px-3 py-2 bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Open Camera Barcode Scanner"
            >
              <Camera className="h-4 w-4 text-[#dc2626]" /> Scan
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['all', 'tees', 'hoodies', 'pants', 'denim', 'jackets', 'vests', 'shoes', 'bundles'].map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-2.5 py-1 text-[10px] uppercase tracking-wider border cursor-pointer ${
                  category === c
                    ? 'bg-white text-black border-white font-bold'
                    : 'bg-[#09090b] text-[#a1a1aa] border-[#27272a] hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[68vh] overflow-y-auto pr-1">
          {filteredProducts.map((p) => (
            <div key={p.id} className="bg-[#111114] border border-[#232329] p-3 flex flex-col justify-between gap-2.5">
              <div className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.image_url || `/media/study/${p.id}-front.webp`}
                  alt={p.name}
                  className="h-14 w-14 object-cover bg-[#1c1c21] border border-[#27272a]"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                  <div className="text-[10px] text-[#71717a]">
                    {p.sku} · HSN {p.hsn_code} ({p.gst_rate}% GST)
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                    ₹{p.price.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#1e1e24]">
                {Object.entries(p.stock || {}).map(([sz, count]) => (
                  <button
                    key={sz}
                    disabled={count <= 0}
                    onClick={() => addToBill(p, sz)}
                    className={`px-2 py-1 text-[11px] font-medium border cursor-pointer tabular-nums ${
                      count <= 0
                        ? 'border-[#1f1f24] text-[#52525b] cursor-not-allowed line-through'
                        : 'border-[#27272a] bg-[#09090b] text-white hover:border-[#dc2626]'
                    }`}
                  >
                    {sz} ({count})
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Live GST Bill Counter */}
      <div className="bg-[#111114] border border-[#232329] p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-[#232329] pb-3">
          <div>
            <h2 className="text-base font-bold text-white">POS & GST Billing</h2>
            <p className="text-[11px] text-[#71717a]">
              Next No: {docType === 'estimate' ? 'EST-' : profile.invoice_prefix}
              {String(profile.next_invoice_seq).padStart(4, '0')}
            </p>
          </div>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocType)}
            className="bg-[#09090b] border border-[#27272a] px-2.5 py-1.5 text-xs text-white"
          >
            <option value="tax_invoice">GST Tax Invoice</option>
            <option value="estimate">Estimate / Quotation</option>
            <option value="proforma">Proforma Invoice</option>
            <option value="credit_note">Credit Note / Return</option>
            <option value="delivery_challan">Delivery Challan</option>
            <option value="bill_of_supply">Bill of Supply (Non-GST)</option>
          </select>
        </div>

        {/* Party / Customer */}
        <div className="space-y-2 text-xs">
          <div className="flex gap-2">
            <select
              value={partyId}
              onChange={(e) => {
                const id = e.target.value;
                setPartyId(id);
                const pt = parties.find((x) => x.id === id);
                if (pt?.state_code && pt.state_code !== profile.state_code) {
                  setIsInterstate(true);
                } else {
                  setIsInterstate(false);
                }
              }}
              className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {parties
                .filter((p) => p.type !== 'supplier')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.phone ? `(${p.phone})` : ''}
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={() => setQuickPartyOpen(true)}
              className="px-3 py-2 border border-[#27272a] bg-[#09090b] text-white hover:border-white flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" /> New
            </button>
          </div>

          {partyId === 'party_walkin' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Customer name (optional)"
                className="bg-[#09090b] border border-[#27272a] px-2.5 py-1.5 text-white"
              />
              <input
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
                placeholder="Mobile for WhatsApp bill"
                className="bg-[#09090b] border border-[#27272a] px-2.5 py-1.5 text-white"
              />
            </div>
          )}

          <label className="flex items-center gap-2 text-[#a1a1aa] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isInterstate}
              onChange={(e) => setIsInterstate(e.target.checked)}
            />
            Interstate Supply (Charge IGST instead of CGST + SGST)
          </label>
        </div>

        {/* Cart Lines */}
        <div className="border-t border-b border-[#232329] py-2 max-h-56 overflow-y-auto space-y-2">
          {cart.length === 0 ? (
            <p className="text-xs text-[#71717a] py-6 text-center">
              Click any size pill on the left to add items to bill.
            </p>
          ) : (
            cart.map((line, idx) => (
              <div key={`${line.product.id}-${line.size}`} className="bg-[#09090b] p-2.5 border border-[#1e1e24] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-white truncate">
                      {line.product.name} <span className="text-[#a1a1aa]">({line.size})</span>
                    </div>
                    <div className="text-[10px] text-[#71717a]">
                      {line.product.sku} · GST {docType === 'bill_of_supply' ? 0 : line.product.gst_rate}%
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((l, i) => (i === idx ? { ...l, qty: l.qty - 1 } : l))
                            .filter((l) => l.qty > 0)
                        )
                      }
                      className="w-6 h-6 border border-[#27272a] text-white cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-5 text-center tabular-nums text-white">{line.qty}</span>
                    <button
                      onClick={() =>
                        setCart((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l))
                        )
                      }
                      className="w-6 h-6 border border-[#27272a] text-white cursor-pointer"
                    >
                      <Plus className="h-3 w-3 mx-auto" />
                    </button>
                    <button
                      onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <label className="flex items-center justify-between bg-[#111114] border border-[#232329] px-2 py-1 text-[#a1a1aa]">
                    <span>Rate ₹</span>
                    <input
                      type="number"
                      min={0}
                      value={line.unit_price}
                      onChange={(e) =>
                        setCart((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, unit_price: Math.max(0, Number(e.target.value)) } : l
                          )
                        )
                      }
                      className="w-16 bg-transparent text-right text-white font-semibold focus:outline-none tabular-nums"
                    />
                  </label>
                  <label className="flex items-center justify-between bg-[#111114] border border-[#232329] px-2 py-1 text-[#a1a1aa]">
                    <span>Disc %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={line.discount_pct}
                      onChange={(e) =>
                        setCart((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? { ...l, discount_pct: Math.min(100, Math.max(0, Number(e.target.value))) }
                              : l
                          )
                        )
                      }
                      className="w-12 bg-transparent text-right text-white font-semibold focus:outline-none tabular-nums"
                    />
                  </label>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals & Payment */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#a1a1aa]">Extra Flat Discount (₹)</span>
            <input
              type="number"
              min={0}
              value={extraDiscount}
              onChange={(e) => setExtraDiscount(Math.max(0, Number(e.target.value)))}
              className="w-24 bg-[#09090b] border border-[#27272a] px-2 py-1 text-right text-white tabular-nums"
            />
          </div>
          <div className="flex justify-between text-[#a1a1aa]">
            <span>Taxable Value</span>
            <span className="tabular-nums">₹{bill.taxable_amount.toFixed(2)}</span>
          </div>
          {isInterstate ? (
            <div className="flex justify-between text-[#a1a1aa]">
              <span>IGST</span>
              <span className="tabular-nums">₹{bill.igst_total.toFixed(2)}</span>
            </div>
          ) : (
            <div className="flex justify-between text-[#a1a1aa]">
              <span>CGST + SGST</span>
              <span className="tabular-nums">
                ₹{(bill.cgst_total + bill.sgst_total).toFixed(2)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-base font-black text-white pt-2 border-t border-[#232329]">
            <span>Grand Total</span>
            <span className="tabular-nums">₹{bill.grand_total.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="block text-[#a1a1aa] mb-1">Payment Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
              className="w-full bg-[#09090b] border border-[#27272a] px-2.5 py-2 text-white"
            >
              <option value="upi">UPI / QR</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="credit">Credit / Udhar (Khata)</option>
              <option value="split">Split / Partial</option>
            </select>
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Received (₹)</label>
            <input
              type="number"
              disabled={paymentMode === 'credit'}
              value={paymentMode === 'credit' ? 0 : paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder={String(bill.grand_total)}
              className="w-full bg-[#09090b] border border-[#27272a] px-2.5 py-2 text-white tabular-nums"
            />
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button
          onClick={handleGenerateBill}
          disabled={saving || cart.length === 0}
          className="w-full bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white font-bold text-sm py-3 flex items-center justify-center gap-2 cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          {saving ? 'Generating Invoice…' : 'Save & Print GST Bill'}
        </button>
      </div>

      {/* Quick Party Modal */}
      {quickPartyOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleQuickParty} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Add Customer / Party</h3>
            <input
              required
              placeholder="Party / Customer Name *"
              value={newParty.name}
              onChange={(e) => setNewParty({ ...newParty, name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="Phone Number"
              value={newParty.phone}
              onChange={(e) => setNewParty({ ...newParty, phone: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="GSTIN (Optional for B2B)"
              value={newParty.gstin}
              onChange={(e) => setNewParty({ ...newParty, gstin: e.target.value.toUpperCase() })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <input
              placeholder="State Code (e.g. 06 for Haryana, 07 for Delhi)"
              value={newParty.state_code}
              onChange={(e) => setNewParty({ ...newParty, state_code: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setQuickPartyOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">
                Save Party
              </button>
            </div>
          </form>
        </div>
      )}

      {createdInv && (
        <InvoicePrintModal invoice={createdInv} profile={profile} onClose={() => setCreatedInv(null)} />
      )}

      {scannerOpen && (
        <BarcodeScannerModal
          onDetected={(code) => {
            handleBarcodeScan(code);
            setScannerOpen(false);
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
