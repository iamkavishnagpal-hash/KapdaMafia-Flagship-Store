'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Plus, Search, Upload, Edit3, Trash2, ExternalLink, X, Check, FileSpreadsheet, Barcode, Download } from 'lucide-react';
import type { OsProduct, ProductStatus, WorldType } from '@/lib/os-db/types';
import BulkUploadModal from './BulkUploadModal';
import BarcodeLabelModal from './BarcodeLabelModal';

const CATEGORIES = ['tees', 'hoodies', 'pants', 'denim', 'jackets', 'vests', 'shoes', 'bundles'];
const APPAREL_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const SHOE_SIZES = ['7', '8', '9', '10', '11'];

export default function ProductsCmsView({
  products,
  onRefresh,
}: {
  products: OsProduct[];
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [worldFilter, setWorldFilter] = useState<'all' | WorldType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [editing, setEditing] = useState<Partial<OsProduct> | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');

  function exportCatalogExcel() {
    const exportRows = products.map((p) => ({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      world: p.world,
      category: p.category,
      price: p.price,
      mrp: p.mrp,
      cost_price: p.cost_price,
      hsn_code: p.hsn_code,
      gst_rate: p.gst_rate,
      gsm: p.gsm,
      fabric: p.fabric,
      fit: p.fit,
      stock_s: p.stock?.S ?? 0,
      stock_m: p.stock?.M ?? 0,
      stock_l: p.stock?.L ?? 0,
      stock_xl: p.stock?.XL ?? 0,
      stock_xxl: p.stock?.XXL ?? 0,
      low_stock_threshold: p.low_stock_threshold,
      status: p.status,
      image_url: p.image_url,
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Catalog');
    XLSX.writeFile(wb, `kapda-mafia-catalog-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    const matchQ =
      !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    const matchW = worldFilter === 'all' || p.world === worldFilter;
    const matchS = statusFilter === 'all' || p.status === statusFilter;
    return matchQ && matchW && matchS;
  });

  function openNew() {
    setEditing({
      name: '',
      world: 'clothing',
      category: 'tees',
      price: 1490,
      mrp: 1990,
      cost_price: 700,
      hsn_code: '6109',
      gst_rate: 5,
      gsm: '280 GSM',
      fabric: '100% Combed Loopback Cotton',
      fit: 'Boxy Drop-Shoulder',
      care: 'Cold machine wash inside out.',
      shipping: 'Dispatched within 24–48 hrs.',
      image_url: '',
      stock: { S: 5, M: 8, L: 8, XL: 6, XXL: 4 },
      low_stock_threshold: 3,
      status: 'published',
      featured: false,
    });
  }

  async function handleImageUpload(file: File, field: 'image_url' | 'fit_image_url') {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setEditing((prev) => (prev ? { ...prev, [field]: data.url } : prev));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing?.name) return;
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save product');
      await onRefresh();
      setEditing(null);
      setMsg('Product saved & synced to live storefront.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this product permanently?')) return;
    await fetch('/api/admin/products?id=' + encodeURIComponent(id), { method: 'DELETE' });
    await onRefresh();
  }

  async function toggleStatus(p: OsProduct) {
    const nextStatus: ProductStatus = p.status === 'published' ? 'draft' : 'published';
    await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...p, status: nextStatus }),
    });
    await onRefresh();
  }

  const totalStock = (p: OsProduct) => Object.values(p.stock || {}).reduce((a, b) => a + Number(b || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Products & Storefront Catalog</h2>
          <p className="text-xs text-[#a1a1aa]">
            Publish, edit, and manage stock across Kapda Mafia & Shoes Mafia. Changes go live immediately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setBulkOpen(true)}
            className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-3.5 py-2.5 flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" /> Upload Your Files
          </button>
          <button
            onClick={exportCatalogExcel}
            className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-3.5 py-2.5 flex items-center gap-2 cursor-pointer"
          >
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button
            onClick={() => setLabelsOpen(true)}
            className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-3.5 py-2.5 flex items-center gap-2 cursor-pointer"
          >
            <Barcode className="h-4 w-4" /> Barcode Labels
          </button>
          <button
            onClick={openNew}
            className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      {msg && (
        <div className="text-xs bg-emerald-950/50 border border-emerald-800 text-emerald-300 px-3.5 py-2 flex justify-between items-center">
          <span>{msg}</span>
          <button onClick={() => setMsg('')} className="text-emerald-400 hover:text-white cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-[#111114] border border-[#232329] p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, SKU, or category…"
            className="w-full bg-[#09090b] border border-[#27272a] pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#dc2626]"
          />
        </div>
        <select
          value={worldFilter}
          onChange={(e) => setWorldFilter(e.target.value as 'all' | WorldType)}
          className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-xs text-white"
        >
          <option value="all">All Worlds</option>
          <option value="clothing">Kapda Mafia (Apparel)</option>
          <option value="shoes">Shoes Mafia (Footwear)</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ProductStatus)}
          className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-xs text-white"
        >
          <option value="all">All Status</option>
          <option value="published">Published (Live)</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Table */}
      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">World / Cat</th>
              <th className="p-3 text-right">Price / MRP</th>
              <th className="p-3 text-right">HSN / GST</th>
              <th className="p-3">Stock Matrix</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {filtered.map((p) => {
              const qty = totalStock(p);
              return (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.image_url || `/media/study/${p.id}-front.webp`}
                        alt={p.name}
                        className="h-10 w-10 object-cover bg-[#1c1c20] border border-[#27272a]"
                      />
                      <div>
                        <div className="font-semibold text-white">{p.name}</div>
                        <div className="text-[11px] text-[#71717a]">SKU: {p.sku}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="capitalize text-[#e4e4e7]">{p.world}</span>
                    <div className="text-[11px] text-[#71717a] uppercase">{p.category}</div>
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    <div className="font-semibold text-white">₹{p.price.toLocaleString('en-IN')}</div>
                    <div className="text-[11px] text-[#71717a] line-through">₹{p.mrp.toLocaleString('en-IN')}</div>
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    <div>{p.hsn_code}</div>
                    <div className="text-[11px] text-[#71717a]">{p.gst_rate}% GST</div>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(p.stock || {}).map(([sz, count]) => (
                        <span
                          key={sz}
                          className={`px-1.5 py-0.5 text-[10px] border tabular-nums ${
                            count <= 0
                              ? 'border-red-900/50 text-red-400 bg-red-950/30'
                              : count <= p.low_stock_threshold
                              ? 'border-amber-800/50 text-amber-300 bg-amber-950/30'
                              : 'border-[#27272a] text-[#d4d4d8] bg-[#09090b]'
                          }`}
                        >
                          {sz}:{count}
                        </span>
                      ))}
                    </div>
                    <div className="text-[10px] text-[#71717a] mt-1">Total: {qty} pcs</div>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => toggleStatus(p)}
                      className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider border cursor-pointer ${
                        p.status === 'published'
                          ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {p.status}
                    </button>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={`/products/${p.id}`}
                        target="_blank"
                        rel="noreferrer"
                        title="View on live storefront"
                        className="p-1.5 text-[#a1a1aa] hover:text-white border border-[#27272a]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        onClick={() => setEditing(p)}
                        title="Edit product"
                        className="p-1.5 text-[#a1a1aa] hover:text-white border border-[#27272a] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        title="Delete product"
                        className="p-1.5 text-red-400 hover:text-red-300 border border-[#27272a] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Product Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-3xl bg-[#111114] border border-[#27272a] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-[#232329] pb-3">
              <h3 className="text-base font-bold text-white">
                {editing.id ? `Edit: ${editing.name}` : 'Publish New Product'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a1a1aa] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#a1a1aa] mb-1">Product Name *</label>
                <input
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">SKU</label>
                <input
                  value={editing.sku || ''}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  placeholder="Auto-generated if blank"
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Barcode (EAN-13 / Code 128)</label>
                <div className="flex gap-1.5">
                  <input
                    value={editing.barcode || ''}
                    onChange={(e) => setEditing({ ...editing, barcode: e.target.value })}
                    placeholder="890..."
                    className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        barcode: '890' + String(Math.floor(1000000000 + Math.random() * 8999999999)).slice(0, 10),
                      })
                    }
                    className="px-2.5 py-2 bg-[#1c1c21] border border-[#27272a] text-white hover:bg-[#27272a] cursor-pointer text-[11px]"
                  >
                    Auto
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Low Stock Alert Threshold</label>
                <input
                  type="number"
                  min={0}
                  value={editing.low_stock_threshold ?? 3}
                  onChange={(e) => setEditing({ ...editing, low_stock_threshold: Math.max(0, Number(e.target.value)) })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">World</label>
                <select
                  value={editing.world || 'clothing'}
                  onChange={(e) => {
                    const w = e.target.value as WorldType;
                    const defaultSizes = w === 'shoes' ? SHOE_SIZES : APPAREL_SIZES;
                    const nextStock: Record<string, number> = {};
                    defaultSizes.forEach((s) => (nextStock[s] = editing.stock?.[s] ?? 5));
                    setEditing({
                      ...editing,
                      world: w,
                      category: w === 'shoes' ? 'shoes' : editing.category === 'shoes' ? 'tees' : editing.category,
                      stock: nextStock,
                    });
                  }}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                >
                  <option value="clothing">Kapda Mafia (Clothing)</option>
                  <option value="shoes">Shoes Mafia (Footwear)</option>
                </select>
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Category</label>
                <select
                  value={editing.category || 'tees'}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-[#a1a1aa] mb-1">Selling Price (₹)</label>
                <input
                  type="number"
                  required
                  value={editing.price ?? 0}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">MRP (₹)</label>
                <input
                  type="number"
                  value={editing.mrp ?? 0}
                  onChange={(e) => setEditing({ ...editing, mrp: Number(e.target.value) })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Cost Price (₹)</label>
                <input
                  type="number"
                  value={editing.cost_price ?? 0}
                  onChange={(e) => setEditing({ ...editing, cost_price: Number(e.target.value) })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">HSN Code</label>
                <input
                  value={editing.hsn_code || '6109'}
                  onChange={(e) => setEditing({ ...editing, hsn_code: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">GST %</label>
                <select
                  value={editing.gst_rate ?? 5}
                  onChange={(e) => setEditing({ ...editing, gst_rate: Number(e.target.value) })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                  <option value={28}>28%</option>
                </select>
              </div>
            </div>

            {/* Image Upload */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#a1a1aa] mb-1">Primary Image URL</label>
                <div className="flex gap-2">
                  <input
                    value={editing.image_url || ''}
                    onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                    placeholder="https://... or upload"
                    className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                  />
                  <label className="px-3 py-2 bg-[#1c1c21] border border-[#27272a] text-white hover:bg-[#27272a] cursor-pointer flex items-center gap-1">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploading ? '…' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f, 'image_url');
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Fit / Model View URL</label>
                <div className="flex gap-2">
                  <input
                    value={editing.fit_image_url || ''}
                    onChange={(e) => setEditing({ ...editing, fit_image_url: e.target.value })}
                    placeholder="Optional fit view"
                    className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                  />
                  <label className="px-3 py-2 bg-[#1c1c21] border border-[#27272a] text-white hover:bg-[#27272a] cursor-pointer flex items-center gap-1">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f, 'fit_image_url');
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#a1a1aa] mb-1">GSM / Weight</label>
                <input
                  value={editing.gsm || ''}
                  onChange={(e) => setEditing({ ...editing, gsm: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Fabric</label>
                <input
                  value={editing.fabric || ''}
                  onChange={(e) => setEditing({ ...editing, fabric: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Fit</label>
                <input
                  value={editing.fit || ''}
                  onChange={(e) => setEditing({ ...editing, fit: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
            </div>

            {/* Size Stock Matrix */}
            <div className="text-xs">
              <label className="block text-[#a1a1aa] mb-1.5">Size-wise Inventory</label>
              <div className="grid grid-cols-5 gap-2">
                {Object.entries(editing.stock || {}).map(([sz, count]) => (
                  <div key={sz} className="bg-[#09090b] border border-[#27272a] p-2">
                    <span className="block text-[10px] text-[#a1a1aa] font-bold">{sz}</span>
                    <input
                      type="number"
                      min={0}
                      value={count}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          stock: { ...(editing.stock || {}), [sz]: Math.max(0, Number(e.target.value)) },
                        })
                      }
                      className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none mt-1"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#232329]">
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2 text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.status === 'published'}
                    onChange={(e) => setEditing({ ...editing, status: e.target.checked ? 'published' : 'draft' })}
                  />
                  Published on Storefront
                </label>
                <label className="flex items-center gap-2 text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                  />
                  Featured Drop
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-xs border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#dc2626] hover:bg-[#b91c1c] text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save & Publish'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {bulkOpen && (
        <BulkUploadModal
          onClose={() => setBulkOpen(false)}
          onImported={async () => {
            await onRefresh();
            setMsg('Bulk Excel/CSV products imported & synced to live storefront.');
          }}
        />
      )}

      {labelsOpen && <BarcodeLabelModal products={products} onClose={() => setLabelsOpen(false)} />}
    </div>
  );
}
