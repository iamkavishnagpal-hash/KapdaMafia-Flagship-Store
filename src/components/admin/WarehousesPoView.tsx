'use client';

import { useEffect, useState } from 'react';
import { Warehouse, Plus, CheckCircle2, ArrowRightLeft } from 'lucide-react';
import type { OsParty, OsPosShift, OsProduct, OsPurchaseOrder, OsStockTransfer, OsWarehouse } from '@/lib/os-db/types';

export default function WarehousesPoView({
  products,
  parties,
  onRefresh,
}: {
  products: OsProduct[];
  parties: OsParty[];
  onRefresh: () => Promise<void>;
}) {
  const [warehouses, setWarehouses] = useState<OsWarehouse[]>([]);
  const [transfers, setTransfers] = useState<OsStockTransfer[]>([]);
  const [pos, setPos] = useState<OsPurchaseOrder[]>([]);
  const [shifts, setShifts] = useState<OsPosShift[]>([]);
  const [poOpen, setPoOpen] = useState(false);
  const [poForm, setPoForm] = useState({ supplier_id: '', product_id: products[0]?.id || '', size: 'M', qty: 20, cost_price: 650 });
  const [shiftCash, setShiftCash] = useState(2000);
  const [closeCash, setCloseCash] = useState(0);

  async function load() {
    const res = await fetch('/api/admin/erp', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setWarehouses(data.warehouses || []);
      setTransfers(data.transfers || []);
      setPos(data.purchaseOrders || []);
      setShifts(data.shifts || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createPo(e: React.FormEvent) {
    e.preventDefault();
    const prod = products.find((p) => p.id === poForm.product_id);
    const sup = parties.find((p) => p.id === poForm.supplier_id);
    if (!prod) return;
    await fetch('/api/admin/erp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'purchase_order',
        supplier_id: sup?.id || null,
        supplier_name: sup?.name || 'Ludhiana Heavy Knit Mills',
        items: [{ product_id: prod.id, name: prod.name, size: poForm.size, qty: poForm.qty, cost_price: poForm.cost_price, gst_rate: prod.gst_rate, line_total: poForm.qty * poForm.cost_price }],
      }),
    });
    setPoOpen(false);
    await load();
  }

  async function receiveGrn(poId: string) {
    await fetch('/api/admin/erp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'receive_grn', po_id: poId }),
    });
    await load();
    await onRefresh();
  }

  async function openShift() {
    await fetch('/api/admin/erp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'open_shift', opening_cash: shiftCash }),
    });
    await load();
  }

  async function closeShift(shiftId: string) {
    await fetch('/api/admin/erp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'close_shift', shift_id: shiftId, counted_cash: closeCash }),
    });
    await load();
  }

  const openShiftRow = shifts.find((s) => s.status === 'open');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Warehouse className="h-5 w-5 text-[#dc2626]" /> Warehouses, Purchase Orders (PO→GRN) & POS Shifts
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Multi-location inventory, PO to Goods Receipt (GRN) stock-in, and POS cash register closing.
          </p>
        </div>
        <button
          onClick={() => setPoOpen(true)}
          className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Create Purchase Order
        </button>
      </div>

      {/* Warehouses & POS Shift */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-[#111114] border border-[#232329] p-4 space-y-2">
          <h3 className="text-sm font-bold text-white">Active Warehouses & Branches</h3>
          {warehouses.map((w) => (
            <div key={w.id} className="flex justify-between items-center bg-[#09090b] border border-[#1e1e24] p-2.5">
              <div>
                <div className="font-bold text-white">{w.name}</div>
                <div className="text-[10px] text-[#71717a]">{w.code} · {w.address}</div>
              </div>
              {w.is_primary && <span className="px-2 py-0.5 bg-emerald-950/50 border border-emerald-800 text-emerald-300 text-[10px]">PRIMARY</span>}
            </div>
          ))}
          {transfers.length > 0 && (
            <p className="text-[11px] text-[#a1a1aa] flex items-center gap-1 pt-1">
              <ArrowRightLeft className="h-3.5 w-3.5" /> {transfers.length} stock transfers logged
            </p>
          )}
        </div>

        <div className="bg-[#111114] border border-[#232329] p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">POS Cash Register & Shift Management</h3>
          {openShiftRow ? (
            <div className="space-y-2">
              <p className="text-emerald-400 font-semibold">
                Active Shift: {openShiftRow.shift_no} · Opening Cash: ₹{openShiftRow.opening_cash}
              </p>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Counted Cash (₹)"
                  value={closeCash || ''}
                  onChange={(e) => setCloseCash(Number(e.target.value))}
                  className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
                <button onClick={() => closeShift(openShiftRow.id)} className="px-4 py-2 bg-amber-600 text-white font-semibold cursor-pointer">
                  Close Register
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="number"
                value={shiftCash}
                onChange={(e) => setShiftCash(Number(e.target.value))}
                placeholder="Opening Float (₹)"
                className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
              <button onClick={openShift} className="px-4 py-2 bg-emerald-600 text-white font-semibold cursor-pointer">
                Open POS Shift
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Purchase Orders */}
      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
          Purchase Orders & Goods Receipt (GRN)
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] text-[#a1a1aa] uppercase text-[10px]">
            <tr>
              <th className="p-3">PO No</th>
              <th className="p-3">Supplier</th>
              <th className="p-3">Items</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {pos.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#71717a]">No purchase orders yet.</td>
              </tr>
            ) : (
              pos.map((po) => (
                <tr key={po.id}>
                  <td className="p-3 font-mono font-bold text-white">{po.po_no}</td>
                  <td className="p-3 text-white">{po.supplier_name}</td>
                  <td className="p-3 text-[#d4d4d8]">
                    {po.items.map((it, i) => (
                      <div key={i}>{it.qty}× {it.name} ({it.size})</div>
                    ))}
                  </td>
                  <td className="p-3 text-right font-bold text-white tabular-nums">₹{po.grand_total.toLocaleString('en-IN')}</td>
                  <td className="p-3 uppercase text-[10px] text-amber-300">{po.status} {po.grn_no ? `(${po.grn_no})` : ''}</td>
                  <td className="p-3 text-right">
                    {po.status === 'ordered' && (
                      <button onClick={() => receiveGrn(po.id)} className="px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <CheckCircle2 className="h-3 w-3" /> Receive GRN (Add Stock)
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {poOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={createPo} className="w-full max-w-md bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Create Purchase Order</h3>
            <select value={poForm.supplier_id} onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white">
              <option value="">Ludhiana Heavy Knit Mills</option>
              {parties.filter((p) => p.type !== 'customer').map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select value={poForm.product_id} onChange={(e) => setPoForm({ ...poForm, product_id: e.target.value })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white">
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input value={poForm.size} onChange={(e) => setPoForm({ ...poForm, size: e.target.value })} placeholder="Size" className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
              <input type="number" min={1} value={poForm.qty} onChange={(e) => setPoForm({ ...poForm, qty: Number(e.target.value) })} placeholder="Qty" className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
              <input type="number" min={1} value={poForm.cost_price} onChange={(e) => setPoForm({ ...poForm, cost_price: Number(e.target.value) })} placeholder="Cost ₹" className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPoOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">Create PO</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
