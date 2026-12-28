'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, X, Check, FileSpreadsheet, AlertCircle } from 'lucide-react';
import type { OsProduct, ProductStatus, WorldType } from '@/lib/os-db/types';

interface ParsedRow {
  name: string;
  sku?: string;
  barcode?: string;
  world: WorldType;
  category: string;
  price: number;
  mrp: number;
  cost_price: number;
  hsn_code: string;
  gst_rate: number;
  gsm: string;
  fabric: string;
  fit: string;
  stock: Record<string, number>;
  low_stock_threshold: number;
  status: ProductStatus;
  image_url: string;
}

const SAMPLE_ROWS = [
  {
    name: 'Midnight Heavyweight Tee',
    sku: 'KM-TEE-201',
    barcode: '8901234567011',
    world: 'clothing',
    category: 'tees',
    price: 1490,
    mrp: 1990,
    discount_pct: 25,
    cost_price: 680,
    hsn_code: '6109',
    gst_rate: 5,
    gsm: '280 GSM',
    fabric: '100% Combed Loopback Cotton',
    fit: 'Boxy Drop-Shoulder',
    stock_s: 10,
    stock_m: 15,
    stock_l: 15,
    stock_xl: 10,
    stock_xxl: 5,
    low_stock_threshold: 3,
    status: 'published',
    image_url: '',
  },
  {
    name: 'Stealth Low Sneaker',
    sku: 'KM-SHO-202',
    barcode: '8901234567028',
    world: 'shoes',
    category: 'shoes',
    price: 3490,
    mrp: 4490,
    discount_pct: 22,
    cost_price: 1650,
    hsn_code: '6404',
    gst_rate: 12,
    gsm: 'Dual-Density EVA',
    fabric: 'Nubuck & Technical Mesh',
    fit: 'True to UK Size',
    stock_7: 6,
    stock_8: 10,
    stock_9: 10,
    stock_10: 8,
    stock_11: 4,
    low_stock_threshold: 2,
    status: 'published',
    image_url: '',
  },
];

export default function BulkUploadModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => Promise<void>;
}) {
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  function downloadTemplate(format: 'xlsx' | 'csv') {
    const ws = XLSX.utils.json_to_sheet(SAMPLE_ROWS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Products');
    if (format === 'xlsx') {
      XLSX.writeFile(wb, 'kapda-mafia-product-template.xlsx');
    } else {
      XLSX.writeFile(wb, 'kapda-mafia-product-template.csv', { bookType: 'csv' });
    }
  }

  async function handleFile(file: File) {
    setError('');
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      if (raw.length === 0) {
        setError('No rows found in the uploaded file.');
        setRows([]);
        return;
      }

      const parsed: ParsedRow[] = raw
        .filter((r) => String(r.name || r['Product Name'] || r['Item Name'] || '').trim() !== '')
        .map((r) => {
          const name = String(r.name || r['Product Name'] || r['Item Name'] || '').trim();
          const worldRaw = String(r.world || r.World || 'clothing').toLowerCase();
          const world: WorldType = worldRaw === 'shoes' ? 'shoes' : 'clothing';
          const category = String(r.category || r.Category || (world === 'shoes' ? 'shoes' : 'tees')).toLowerCase();
          const mrp = Number(r.mrp || r.MRP || r.price || r['Selling Price'] || 0);
          const discPct = Number(r.discount_pct || r['Discount %'] || 0);
          const rawPrice = Number(r.price || r['Selling Price'] || 0);
          const price = rawPrice > 0 ? rawPrice : discPct > 0 && mrp > 0 ? Math.round(mrp * (1 - discPct / 100)) : mrp;

          const stock: Record<string, number> =
            world === 'shoes'
              ? {
                  '7': Number(r.stock_7 || r['7'] || 0),
                  '8': Number(r.stock_8 || r['8'] || 0),
                  '9': Number(r.stock_9 || r['9'] || 0),
                  '10': Number(r.stock_10 || r['10'] || 0),
                  '11': Number(r.stock_11 || r['11'] || 0),
                }
              : {
                  S: Number(r.stock_s || r.S || 0),
                  M: Number(r.stock_m || r.M || 0),
                  L: Number(r.stock_l || r.L || 0),
                  XL: Number(r.stock_xl || r.XL || 0),
                  XXL: Number(r.stock_xxl || r.XXL || 0),
                };

          const statusRaw = String(r.status || r.Status || 'published').toLowerCase();
          const status: ProductStatus = statusRaw === 'draft' ? 'draft' : statusRaw === 'archived' ? 'archived' : 'published';

          return {
            name,
            sku: String(r.sku || r.SKU || r['Item Code'] || '').trim() || undefined,
            barcode: String(r.barcode || r.Barcode || '').trim() || undefined,
            world,
            category,
            price,
            mrp: mrp || price,
            cost_price: Number(r.cost_price || r['Purchase Price'] || r['Cost Price'] || Math.round(price * 0.5)),
            hsn_code: String(r.hsn_code || r.HSN || (world === 'shoes' ? '6404' : '6109')),
            gst_rate: Number(r.gst_rate || r['GST %'] || (world === 'shoes' ? 12 : 5)),
            gsm: String(r.gsm || r.GSM || ''),
            fabric: String(r.fabric || r.Fabric || ''),
            fit: String(r.fit || r.Fit || ''),
            stock,
            low_stock_threshold: Number(r.low_stock_threshold || r['Low Stock'] || 3),
            status,
            image_url: String(r.image_url || r['Image URL'] || ''),
          };
        });

      if (parsed.length === 0) {
        setError('Could not find any valid rows with a "name" (or "Product Name" / "Item Name") column.');
      }
      setRows(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse file. Use .xlsx, .xls, or .csv');
    }
  }

  async function handleImport() {
    if (rows.length === 0) return;
    setImporting(true);
    setError('');
    try {
      const res = await fetch('/api/admin/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      await onImported();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#111114] border border-[#27272a] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#232329] pb-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#dc2626]" />
            <div>
              <h3 className="text-base font-bold text-white">Upload Your Files (Bulk Excel / CSV Import)</h3>
              <p className="text-[11px] text-[#a1a1aa]">
                Import products, categories, prices, discounts, barcodes, HSN/GST & size stock in one shot.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#a1a1aa] hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step 1: Format & Sample Template */}
        <div className="bg-[#09090b] border border-[#232329] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-white">1. Supported Excel / CSV Format</p>
              <p className="text-[#a1a1aa] mt-0.5">
                Download the ready-made template below or match these column headers in your `.xlsx` / `.csv` file:
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => downloadTemplate('xlsx')}
                className="px-3 py-2 bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Sample Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => downloadTemplate('csv')}
                className="px-3 py-2 bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Sample CSV (.csv)
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
            {[
              'name*',
              'sku',
              'barcode',
              'world (clothing/shoes)',
              'category',
              'price',
              'mrp',
              'discount_pct',
              'cost_price',
              'hsn_code',
              'gst_rate (0/5/12/18/28)',
              'stock_s..stock_xxl / stock_7..11',
              'low_stock_threshold',
              'status (published/draft)',
              'image_url',
            ].map((col) => (
              <span key={col} className="px-2 py-1 bg-[#141418] border border-[#27272a] text-[#d4d4d8] font-mono">
                {col}
              </span>
            ))}
          </div>
        </div>

        {/* Step 2: Upload Dropzone */}
        <label className="block border-2 border-dashed border-[#2e2e36] hover:border-[#dc2626] bg-[#09090b] p-8 text-center cursor-pointer transition-colors">
          <Upload className="h-8 w-8 text-[#dc2626] mx-auto mb-2" />
          <p className="text-sm font-bold text-white">
            {fileName ? `Selected: ${fileName}` : 'Click to Upload Your Files (.xlsx, .xls, .csv)'}
          </p>
          <p className="text-xs text-[#71717a] mt-1">
            Existing SKUs/slugs are updated automatically; new products are created and published.
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </label>

        {error && (
          <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950/40 border border-red-900/50 px-3 py-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step 3: Preview */}
        {rows.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-white">Preview ({rows.length} products ready to import)</p>
            <div className="border border-[#232329] max-h-60 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#09090b] border-b border-[#232329] text-[#a1a1aa] text-[10px] uppercase">
                  <tr>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">SKU / Barcode</th>
                    <th className="p-2.5">Cat</th>
                    <th className="p-2.5 text-right">Price / MRP</th>
                    <th className="p-2.5 text-right">GST</th>
                    <th className="p-2.5 text-right">Total Stock</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e1e24]">
                  {rows.map((r, i) => {
                    const totalQty = Object.values(r.stock).reduce((a, b) => a + b, 0);
                    return (
                      <tr key={i}>
                        <td className="p-2.5 font-semibold text-white">{r.name}</td>
                        <td className="p-2.5 text-[#a1a1aa]">
                          {r.sku || 'Auto'} · {r.barcode || 'Auto'}
                        </td>
                        <td className="p-2.5 uppercase text-[#d4d4d8]">{r.category}</td>
                        <td className="p-2.5 text-right tabular-nums text-white">
                          ₹{r.price} <span className="text-[#71717a] line-through">₹{r.mrp}</span>
                        </td>
                        <td className="p-2.5 text-right tabular-nums">{r.gst_rate}%</td>
                        <td className="p-2.5 text-right tabular-nums">{totalQty}</td>
                        <td className="p-2.5 uppercase text-[10px] text-emerald-400">{r.status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-[#232329]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={rows.length === 0 || importing}
            onClick={handleImport}
            className="px-5 py-2 text-xs font-bold bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            {importing ? 'Importing…' : `Import & Sync ${rows.length} Products`}
          </button>
        </div>
      </div>
    </div>
  );
}
