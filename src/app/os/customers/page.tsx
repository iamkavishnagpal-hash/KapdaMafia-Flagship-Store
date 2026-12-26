'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { OsShell } from '@/components/os-shell';
import { Users, Truck, Plus, CheckCircle2, AlertCircle, Loader2, X } from 'lucide-react';

interface CustomerRow {
  name: string;
  phone: string | null;
  orderCount: number;
  totalSpentPaise: number;
  netSalesPaise: number;
  lastOrderAt: string;
}

interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  supplierPhone: string | null;
  status: 'ORDERED' | 'RECEIVED';
  totalCostPaise: number;
  journalId: string | null;
  createdAt: string;
  receivedAt: string | null;
  lines: Array<{ variantId: string; sku: string; qty: number; unitCostPaise: number; lineTotalPaise: number }>;
}

interface CatalogVariant {
  variantId: string;
  sku: string;
  itemName: string;
  unitCostPaise: number;
}

function fmtInr(paise: number): string {
  return `₹${Math.floor(Math.abs(paise) / 100).toLocaleString('en-IN')}.${String(Math.abs(paise) % 100).padStart(2, '0')}`;
}

export default function CustomersAndSuppliersPage() {
  const [tab, setTab] = useState<'customers' | 'suppliers'>('customers');
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [catalog, setCatalog] = useState<CatalogVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showCreatePo, setShowCreatePo] = useState(false);
  const [supplierName, setSupplierName] = useState('');
  const [selectedVariant, setSelectedVariant] = useState('');
  const [poQty, setPoQty] = useState('10');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, pRes, catRes] = await Promise.all([
        fetch('/api/business/v1/g6/parties', { cache: 'no-store' }),
        fetch('/api/business/v1/g6/purchases', { cache: 'no-store' }),
        fetch('/api/business/v1/catalog', { cache: 'no-store' }),
      ]);
      if (cRes.ok) {
        const d = await cRes.json();
        setCustomers(d.customers || []);
      }
      if (pRes.ok) {
        const d = await pRes.json();
        setPos(d.purchaseOrders || []);
      }
      if (catRes.ok) {
        const d = await catRes.json();
        const items = d.items || [];
        setCatalog(items);
        if (items.length > 0 && !selectedVariant) setSelectedVariant(items[0].variantId);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedVariant]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const qty = parseInt(poQty, 10);
      const res = await fetch('/api/business/v1/g6/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE',
          supplierName,
          lines: [{ variantId: selectedVariant, qty }],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Failed to create PO' });
        return;
      }
      setMsg({ type: 'ok', text: `Created Purchase Order ${data.poNumber}` });
      setShowCreatePo(false);
      setSupplierName('');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleReceiveGrn = async (poId: string) => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/business/v1/g6/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'RECEIVE_GRN', poId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Failed to receive GRN' });
        return;
      }
      setMsg({ type: 'ok', text: `GRN completed for ${data.poNumber} — Stock incremented & GL posted (Dr Inventory / Cr AP).` });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <OsShell
      title="Customers CRM & Purchase Orders"
      subtitle="Real invoice-aggregated customer profiles and atomic Supplier PO -> GRN procurement with Accounts Payable GL."
      actions={
        <button onClick={() => { setTab('suppliers'); setShowCreatePo(true); }} className="os-btn-primary text-xs">
          <Plus className="w-3.5 h-3.5" />
          <span>New Purchase Order</span>
        </button>
      }
    >
      <div className="space-y-4 max-w-7xl mx-auto">
        {msg && (
          <div className={`flex items-center gap-2 p-3 rounded-lg text-xs border ${msg.type === 'ok' ? 'bg-[#ECF7F0] border-[#BEE3CD] text-[#266842]' : 'bg-[#FDF2F2] border-[#F6CECE] text-[#B44646]'}`}>
            {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="flex gap-2">
          <button onClick={() => setTab('customers')} className={tab === 'customers' ? 'os-btn-primary text-xs' : 'os-btn-secondary text-xs'}>
            <Users className="w-3.5 h-3.5" />
            <span>Customers ({customers.length})</span>
          </button>
          <button onClick={() => setTab('suppliers')} className={tab === 'suppliers' ? 'os-btn-primary text-xs' : 'os-btn-secondary text-xs'}>
            <Truck className="w-3.5 h-3.5" />
            <span>Purchase Orders &amp; GRN ({pos.length})</span>
          </button>
        </div>

        <div className="os-panel p-5">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
              <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
              <span>Loading workspace records...</span>
            </div>
          ) : tab === 'customers' ? (
            customers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#839188]">
                No customer sales recorded yet. Complete a POS bill to populate CRM history automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="os-data-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th className="text-right">Invoices</th>
                      <th className="text-right">Net Sales</th>
                      <th className="text-right">Gross Spend</th>
                      <th className="text-right">Last Visit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c, idx) => (
                      <tr key={idx}>
                        <td className="font-semibold text-[#1B221E]">{c.name}</td>
                        <td className="font-mono text-xs text-[#525E57]">{c.phone || '—'}</td>
                        <td className="text-right font-mono">{c.orderCount}</td>
                        <td className="text-right font-mono">{fmtInr(c.netSalesPaise)}</td>
                        <td className="text-right font-mono font-bold text-[#1B221E]">{fmtInr(c.totalSpentPaise)}</td>
                        <td className="text-right font-mono text-[11px] text-[#839188]">
                          {new Date(c.lastOrderAt).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : pos.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#839188]">
              No purchase orders yet. Create a PO and receive GRN to replenish stock with balanced GL 2000 posting.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="os-data-table">
                <thead>
                  <tr>
                    <th>PO #</th>
                    <th>Supplier</th>
                    <th>Items</th>
                    <th className="text-right">Total Cost</th>
                    <th className="text-center">Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pos.map((po) => (
                    <tr key={po.id}>
                      <td className="font-mono font-bold text-[#5A7360]">{po.poNumber}</td>
                      <td className="font-semibold text-[#1B221E]">{po.supplierName}</td>
                      <td className="font-mono text-[11px] text-[#525E57]">
                        {po.lines.map((l) => `${l.sku} ×${l.qty}`).join(', ')}
                      </td>
                      <td className="text-right font-mono font-bold">{fmtInr(po.totalCostPaise)}</td>
                      <td className="text-center">
                        <span className={`os-pill ${po.status === 'RECEIVED' ? 'os-pill-success' : 'os-pill-warning'}`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="text-right">
                        {po.status === 'ORDERED' ? (
                          <button
                            disabled={saving}
                            onClick={() => handleReceiveGrn(po.id)}
                            className="os-btn-primary text-[11px] py-1 px-2.5"
                          >
                            Receive GRN
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-[#839188]">Posted</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showCreatePo && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePo} className="bg-white rounded-2xl border border-[#E5E2DA] shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFECE5] pb-2">
              <span className="font-bold text-sm text-[#1B221E]">Create Purchase Order</span>
              <button type="button" onClick={() => setShowCreatePo(false)}>
                <X className="w-4 h-4 text-[#839188]" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Supplier Name</label>
                <input
                  required
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Ludhiana Cotton Mills"
                  className="w-full h-10 px-2.5 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">SKU Variant</label>
                <select
                  value={selectedVariant}
                  onChange={(e) => setSelectedVariant(e.target.value)}
                  className="w-full h-10 px-2.5 bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                >
                  {catalog.map((v) => (
                    <option key={v.variantId} value={v.variantId}>
                      {v.sku} — {v.itemName} ({fmtInr(v.unitCostPaise)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-[#525E57] block mb-1">Order Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={poQty}
                  onChange={(e) => setPoQty(e.target.value)}
                  className="w-full h-10 px-2.5 font-mono bg-[#FAF9F5] border border-[#E5E2DA] rounded-lg"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCreatePo(false)} className="os-btn-secondary flex-1">Cancel</button>
              <button type="submit" disabled={saving} className="os-btn-primary flex-1">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create PO'}
              </button>
            </div>
          </form>
        </div>
      )}
    </OsShell>
  );
}
