'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { OsShell } from '@/components/os-shell';
import { Plus, Loader2, Boxes, AlertCircle, CheckCircle2, X } from 'lucide-react';

interface InventoryRow {
  variantId: string;
  brandLabel: string;
  category: string;
  itemName: string;
  variantLabel: string;
  sku: string;
  hsnSac: string;
  gstRateBps: number;
  unitPricePaise: number;
  unitCostPaise: number;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
}

function fmtInr(paise: number): string {
  return `₹${Math.floor(Math.abs(paise) / 100).toLocaleString('en-IN')}.${String(Math.abs(paise) % 100).padStart(2, '0')}`;
}

export default function InventoryPage() {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<InventoryRow | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('5');
  const [adjustType, setAdjustType] = useState<'OPENING' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'DAMAGE'>('ADJUSTMENT_IN');
  const [adjustReason, setAdjustReason] = useState('Physical cycle count');
  const [saving, setSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('1999');
  const [newCost, setNewCost] = useState('800');
  const [newGst, setNewGst] = useState('1200');
  const [newQty, setNewQty] = useState('10');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/business/v1/catalog', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setRows(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    setMsg(null);
    try {
      const raw = parseInt(adjustDelta, 10);
      if (!Number.isInteger(raw) || raw === 0) {
        setMsg({ type: 'err', text: 'Enter a non-zero integer quantity.' });
        return;
      }
      const signed =
        adjustType === 'ADJUSTMENT_OUT' || adjustType === 'DAMAGE' ? -Math.abs(raw) : Math.abs(raw);
      const res = await fetch('/api/business/v1/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: adjustTarget.variantId,
          qtyDelta: signed,
          movementType: adjustType,
          reason: adjustReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Adjustment failed' });
        return;
      }
      setMsg({ type: 'ok', text: `Updated ${adjustTarget.sku}: On-Hand is now ${data.onHandQty}` });
      setAdjustTarget(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/business/v1/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName,
          sku: newSku,
          unitPricePaise: Math.round(Number(newPrice) * 100),
          unitCostPaise: Math.round(Number(newCost) * 100),
          gstRateBps: Number(newGst),
          openingQty: parseInt(newQty, 10) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Failed to add SKU' });
        return;
      }
      setMsg({ type: 'ok', text: `Created SKU ${newSku.toUpperCase()} with opening stock ${newQty}` });
      setShowCreate(false);
      setNewSku('');
      setNewName('');
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <OsShell
      title="Inventory & Stock Ledger"
      subtitle="Append-only stock movements reconciled to live balance projections across your active business."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/os/inventory/import" className="os-btn-secondary text-xs">Import catalog</Link>
          <button onClick={() => setShowCreate(true)} className="os-btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>Add SKU &amp; Opening Stock</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4 max-w-7xl mx-auto">
        {msg && (
          <div
            className={`flex items-center gap-2 p-3 rounded-lg text-xs border ${
              msg.type === 'ok'
                ? 'bg-[#ECF7F0] border-[#BEE3CD] text-[#266842]'
                : 'bg-[#FDF2F2] border-[#F6CECE] text-[#B44646]'
            }`}
          >
            {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="os-panel p-4">
          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
              <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
              <span>Loading stock balances...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="os-data-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Brand</th>
                    <th>GST / HSN</th>
                    <th className="text-right">Cost</th>
                    <th className="text-right">Price</th>
                    <th className="text-right">On-Hand</th>
                    <th className="text-right">Available</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.variantId}>
                      <td className="font-mono font-bold text-[#1B221E]">{r.sku}</td>
                      <td>
                        <div className="font-semibold text-[#1B221E]">{r.itemName}</div>
                        <div className="text-[11px] text-[#839188]">{r.variantLabel}</div>
                      </td>
                      <td>
                        <span className="os-pill os-pill-neutral">{r.brandLabel}</span>
                      </td>
                      <td className="font-mono text-[11px] text-[#525E57]">
                        {r.gstRateBps / 100}% • {r.hsnSac}
                      </td>
                      <td className="text-right font-mono text-[#525E57]">{fmtInr(r.unitCostPaise)}</td>
                      <td className="text-right font-mono font-bold">{fmtInr(r.unitPricePaise)}</td>
                      <td className="text-right font-mono font-bold">{r.onHandQty}</td>
                      <td className="text-right">
                        <span
                          className={`os-pill ${
                            r.availableQty <= 0
                              ? 'os-pill-danger'
                              : r.availableQty <= 4
                              ? 'os-pill-warning'
                              : 'os-pill-success'
                          }`}
                        >
                          {r.availableQty}
                        </span>
                      </td>
                      <td className="text-right">
                        <button
                          onClick={() => {
                            setAdjustTarget(r);
                            setAdjustDelta('5');
                            setAdjustType('ADJUSTMENT_IN');
                          }}
                          className="os-btn-secondary text-[11px] py-1 px-2.5"
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={submitAdjust} className="bg-white rounded-2xl border border-[#E5E2DA] shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFECE5] pb-2">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-[#5A7360]" />
                <span className="font-bold text-sm text-[#1B221E]">Adjust {adjustTarget.sku}</span>
              </div>
              <button type="button" onClick={() => setAdjustTarget(null)}>
                <X className="w-4 h-4 text-[#839188]" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Movement Type</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value as typeof adjustType)}
                  className="w-full h-10 px-2.5 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                >
                  <option value="OPENING">Opening Stock (+)</option>
                  <option value="ADJUSTMENT_IN">Adjustment In (+)</option>
                  <option value="ADJUSTMENT_OUT">Adjustment Out (-)</option>
                  <option value="DAMAGE">Damage Write-off (-)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="w-full h-10 px-2.5 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Reason (Audit Trail)</label>
                <input
                  type="text"
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full h-10 px-2.5 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="os-btn-secondary flex-1">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="os-btn-primary flex-1">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Commit Movement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create SKU Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={submitCreate} className="bg-white rounded-2xl border border-[#E5E2DA] shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFECE5] pb-2">
              <span className="font-bold text-sm text-[#1B221E]">Add SKU &amp; Opening Stock</span>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="w-4 h-4 text-[#839188]" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="font-bold text-[#525E57] block mb-1">Product Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Heavyweight Utility Jacket"
                  className="w-full h-10 px-2.5 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">SKU</label>
                <input
                  required
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  placeholder="KM-JKT-BLK-L"
                  className="w-full h-10 px-2.5 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">GST Slab</label>
                <select
                  value={newGst}
                  onChange={(e) => setNewGst(e.target.value)}
                  className="w-full h-10 px-2.5 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                >
                  <option value="0">0% Exempt</option>
                  <option value="500">5% GST</option>
                  <option value="1200">12% GST</option>
                  <option value="1800">18% GST</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Unit Price (₹)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full h-10 px-2.5 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Unit Cost (₹)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  className="w-full h-10 px-2.5 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="font-bold text-[#525E57] block mb-1">Opening Stock Qty</label>
                <input
                  type="number"
                  min="0"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  className="w-full h-10 px-2.5 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="os-btn-secondary flex-1">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="os-btn-primary flex-1">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save SKU'}
              </button>
            </div>
          </form>
        </div>
      )}
    </OsShell>
  );
}
