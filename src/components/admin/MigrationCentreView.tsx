'use client';

import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, Check, AlertTriangle, Download } from 'lucide-react';
import type { OsMigrationBatch } from '@/lib/os-db/types';

type SourceSys = 'mybillbook' | 'vyapar' | 'excel' | 'csv';
type ImportKind = 'products' | 'parties' | 'invoices' | 'expenses';

const TARGET_FIELDS: Record<ImportKind, Array<{ key: string; label: string; required?: boolean }>> = {
  products: [
    { key: 'name', label: 'Product / Item Name', required: true },
    { key: 'sku', label: 'SKU / Item Code' },
    { key: 'barcode', label: 'Barcode' },
    { key: 'category', label: 'Category' },
    { key: 'price', label: 'Selling Price (₹)' },
    { key: 'mrp', label: 'MRP (₹)' },
    { key: 'cost_price', label: 'Purchase / Cost Price (₹)' },
    { key: 'hsn_code', label: 'HSN Code' },
    { key: 'gst_rate', label: 'GST %' },
    { key: 'qty', label: 'Opening Stock Qty' },
  ],
  parties: [
    { key: 'name', label: 'Party / Customer / Supplier Name', required: true },
    { key: 'phone', label: 'Mobile / Phone' },
    { key: 'gstin', label: 'GSTIN' },
    { key: 'type', label: 'Type (customer/supplier)' },
    { key: 'billing_address', label: 'Address' },
    { key: 'opening_balance', label: 'Opening Balance (₹)' },
  ],
  invoices: [
    { key: 'invoice_no', label: 'Invoice / Bill No' },
    { key: 'customer_name', label: 'Customer / Party Name', required: true },
    { key: 'customer_phone', label: 'Customer Phone' },
    { key: 'item_name', label: 'Item / Particulars' },
    { key: 'grand_total', label: 'Total Amount (₹)', required: true },
    { key: 'gst_rate', label: 'GST %' },
  ],
  expenses: [
    { key: 'title', label: 'Expense Title / Particulars', required: true },
    { key: 'category', label: 'Category' },
    { key: 'amount', label: 'Amount (₹)', required: true },
    { key: 'expense_date', label: 'Date (YYYY-MM-DD)' },
    { key: 'party_name', label: 'Vendor / Paid To' },
  ],
};

function autoMapColumn(targetKey: string, headers: string[]): string {
  const aliases: Record<string, string[]> = {
    name: ['name', 'item name', 'product name', 'party name', 'customer name', 'particulars'],
    sku: ['sku', 'item code', 'code', 'hsn/sku'],
    barcode: ['barcode', 'ean', 'upc'],
    category: ['category', 'item category', 'group'],
    price: ['price', 'sale price', 'selling price', 'rate', 'mrp'],
    mrp: ['mrp', 'retail price'],
    cost_price: ['cost_price', 'purchase price', 'cost price', 'buy price'],
    hsn_code: ['hsn', 'hsn code', 'hsn/sac'],
    gst_rate: ['gst', 'gst %', 'tax rate', 'gst rate'],
    qty: ['qty', 'quantity', 'stock', 'current stock', 'opening stock'],
    phone: ['phone', 'mobile', 'contact', 'phone no'],
    gstin: ['gstin', 'gst no', 'gst number'],
    type: ['type', 'party type'],
    billing_address: ['address', 'billing address'],
    opening_balance: ['opening balance', 'balance', 'receivable'],
    invoice_no: ['invoice no', 'bill no', 'invoice number', 'voucher no'],
    customer_name: ['customer name', 'party name', 'buyer', 'name'],
    customer_phone: ['phone', 'mobile'],
    item_name: ['item name', 'items', 'particulars'],
    grand_total: ['total', 'grand total', 'amount', 'net amount', 'invoice amount'],
    title: ['title', 'particulars', 'description', 'expense', 'notes'],
    amount: ['amount', 'total', 'expense amount'],
    expense_date: ['date', 'bill date', 'expense date'],
    party_name: ['party', 'vendor', 'paid to'],
  };
  const candidates = aliases[targetKey] || [targetKey];
  for (const h of headers) {
    const hl = h.trim().toLowerCase();
    if (candidates.some((c) => hl === c || hl.includes(c))) return h;
  }
  return '';
}

export default function MigrationCentreView({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const [source, setSource] = useState<SourceSys>('mybillbook');
  const [importType, setImportType] = useState<ImportKind>('products');
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [batches, setBatches] = useState<OsMigrationBatch[]>([]);
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState('');

  async function loadBatches() {
    const res = await fetch('/api/admin/migrate', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setBatches(data.batches || []);
    }
  }

  useEffect(() => {
    loadBatches();
  }, []);

  async function handleFile(file: File) {
    setFileName(file.name);
    setMsg('');
    if (file.name.toLowerCase().endsWith('.pdf')) {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/migrate/parse-pdf', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Could not parse PDF.');
        setRawRows([]);
        setHeaders([]);
        return;
      }
      const cols = Object.keys(data.rows[0] || {});
      setHeaders(cols);
      setRawRows(data.rows);
      const auto: Record<string, string> = {};
      for (const f of TARGET_FIELDS[importType]) {
        auto[f.key] = autoMapColumn(f.key, cols);
      }
      setMapping(auto);
      return;
    }
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (json.length === 0) {
      setMsg('No rows found in file.');
      return;
    }
    const cols = Object.keys(json[0]);
    setHeaders(cols);
    setRawRows(json);
    const auto: Record<string, string> = {};
    for (const f of TARGET_FIELDS[importType]) {
      auto[f.key] = autoMapColumn(f.key, cols);
    }
    setMapping(auto);
  }

  const mappedRows = rawRows.map((r) => {
    const out: Record<string, unknown> = {};
    for (const f of TARGET_FIELDS[importType]) {
      const srcCol = mapping[f.key];
      if (srcCol) out[f.key] = r[srcCol];
    }
    return out;
  });

  const requiredField = TARGET_FIELDS[importType].find((f) => f.required)?.key || 'name';
  const validRows = mappedRows.filter((r) => String(r[requiredField] || '').trim() !== '');
  const invalidCount = mappedRows.length - validRows.length;
  const totalValue = validRows.reduce(
    (s, r) => s + Number(r.grand_total || r.amount || r.price || r.opening_balance || 0),
    0
  );

  async function runApprovedImport() {
    if (validRows.length === 0) return;
    setImporting(true);
    setMsg('');
    const res = await fetch('/api/admin/migrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source_system: source,
        import_type: importType,
        file_name: fileName,
        rows: validRows,
        reconciliation: { source_rows: rawRows.length, valid_rows: validRows.length, expected_value: totalValue },
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Batch ${data.batch.batch_no} completed: ${data.batch.imported_rows} imported, ${data.batch.skipped_rows} skipped, ${data.batch.failed_rows} failed.`);
      setRawRows([]);
      setHeaders([]);
      await loadBatches();
      await onRefresh();
    } else {
      setMsg(data.error || 'Import failed');
    }
    setImporting(false);
  }

  function downloadSample(src: SourceSys, kind: ImportKind) {
    const sample: Record<ImportKind, Array<Record<string, unknown>>> = {
      products: [{ 'Item Name': 'Sample Oversized Tee', 'Item Code': 'MBB-101', Category: 'tees', 'Sale Price': 1490, MRP: 1990, 'Purchase Price': 680, HSN: '6109', 'GST %': 5, 'Current Stock': 25 }],
      parties: [{ 'Party Name': 'Delhi Streetwear Distributors', 'Phone No': '9811099887', GSTIN: '07AABCD1234E1Z5', 'Party Type': 'customer', Address: 'Connaught Place, Delhi', 'Opening Balance': 4500 }],
      invoices: [{ 'Invoice No': 'MBB/25-26/041', 'Party Name': 'Aarav Sharma', Phone: '9811012345', 'Item Name': 'Carbon Boxy Hoodie', Amount: 2590, 'GST %': 12 }],
      expenses: [{ Date: '2026-12-15', Category: 'Rent', Particulars: 'NIT-5 Store Monthly Rent', Amount: 35000, Vendor: 'NIT-5 Landlord' }],
    };
    const ws = XLSX.utils.json_to_sheet(sample[kind]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Export');
    XLSX.writeFile(wb, `${src}-${kind}-sample.xlsx`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-400" /> Data Import & Migration Centre
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Migrate historical items, parties, invoices & expenses from myBillBook, Vyapar, Excel, or CSV with column mapping & reconciliation.
          </p>
        </div>
        <button
          onClick={() => downloadSample(source, importType)}
          className="px-3.5 py-2 bg-[#1c1c21] border border-[#27272a] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Download {source.toUpperCase()} {importType} Template
        </button>
      </div>

      {msg && (
        <div className="text-xs bg-emerald-950/50 border border-emerald-800 text-emerald-300 px-4 py-2.5">
          {msg}
        </div>
      )}

      {/* Source & Type Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#111114] border border-[#232329] p-4 text-xs">
        <div>
          <label className="block text-[#a1a1aa] mb-1">Source Software</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as SourceSys)}
            className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          >
            <option value="mybillbook">myBillBook Export (.xlsx / .csv)</option>
            <option value="vyapar">Vyapar Export (.xlsx / .csv)</option>
            <option value="excel">Generic Excel (.xlsx / .xls)</option>
            <option value="csv">CSV File (.csv)</option>
          </select>
        </div>
        <div>
          <label className="block text-[#a1a1aa] mb-1">Record Type</label>
          <select
            value={importType}
            onChange={(e) => {
              const k = e.target.value as ImportKind;
              setImportType(k);
              setRawRows([]);
              setHeaders([]);
            }}
            className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          >
            <option value="products">Products & Opening Stock</option>
            <option value="parties">Customers & Suppliers (Parties)</option>
            <option value="invoices">Historical Sales Invoices</option>
            <option value="expenses">Shop Expenses</option>
          </select>
        </div>
      </div>

      {/* File Dropzone */}
      <label className="block border-2 border-dashed border-[#2e2e36] hover:border-[#dc2626] bg-[#111114] p-7 text-center cursor-pointer">
        <Upload className="h-7 w-7 text-[#dc2626] mx-auto mb-2" />
        <p className="text-sm font-bold text-white">
          {fileName ? `Loaded: ${fileName} (${rawRows.length} rows)` : `Upload ${source.toUpperCase()} Export (.xlsx, .xls, .csv)`}
        </p>
        <input
          type="file"
          accept=".xlsx,.xls,.csv,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </label>

      {/* Intelligent Column Mapping & Reconciliation Preview */}
      {headers.length > 0 && (
        <div className="bg-[#111114] border border-[#232329] p-4 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
            Intelligent Column Mapping & Reconciliation
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TARGET_FIELDS[importType].map((f) => (
              <div key={f.key} className="bg-[#09090b] border border-[#1e1e24] p-2.5">
                <label className="block text-[11px] text-[#a1a1aa] mb-1">
                  {f.label} {f.required ? <span className="text-red-400">*</span> : ''}
                </label>
                <select
                  value={mapping[f.key] || ''}
                  onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                  className="w-full bg-[#111114] border border-[#27272a] px-2 py-1.5 text-white"
                >
                  <option value="">— Ignore / Unmapped —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="bg-[#09090b] p-3 border border-[#1e1e24]">
              <span className="text-[#a1a1aa]">Total Source Rows</span>
              <div className="text-lg font-bold text-white tabular-nums">{rawRows.length}</div>
            </div>
            <div className="bg-[#09090b] p-3 border border-[#1e1e24]">
              <span className="text-[#a1a1aa]">Valid Ready Rows</span>
              <div className="text-lg font-bold text-emerald-400 tabular-nums">{validRows.length}</div>
            </div>
            <div className="bg-[#09090b] p-3 border border-[#1e1e24]">
              <span className="text-[#a1a1aa]">Invalid / Skipped</span>
              <div className="text-lg font-bold text-amber-300 tabular-nums">{invalidCount}</div>
            </div>
            <div className="bg-[#09090b] p-3 border border-[#1e1e24]">
              <span className="text-[#a1a1aa]">Expected Value</span>
              <div className="text-lg font-bold text-white tabular-nums">₹{totalValue.toLocaleString('en-IN')}</div>
            </div>
          </div>

          {invalidCount > 0 && (
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              <span>{invalidCount} rows are missing required fields and will be skipped safely.</span>
            </div>
          )}

          <button
            onClick={runApprovedImport}
            disabled={importing || validRows.length === 0}
            className="bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white font-bold px-5 py-2.5 flex items-center gap-2 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            {importing ? 'Migrating…' : `Approve & Import ${validRows.length} Records`}
          </button>
        </div>
      )}

      {/* Migration Batch History */}
      <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
        <div className="p-3 border-b border-[#232329] bg-[#09090b] text-xs font-bold text-white">
          Migration Batch History & Reconciliation Log
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#232329] text-[#a1a1aa] uppercase text-[10px]">
            <tr>
              <th className="p-3">Batch No</th>
              <th className="p-3">Source / Type</th>
              <th className="p-3">File</th>
              <th className="p-3 text-right">Imported / Total</th>
              <th className="p-3">Approved By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e1e24]">
            {batches.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#71717a]">
                  No migration batches executed yet.
                </td>
              </tr>
            ) : (
              batches.map((b) => (
                <tr key={b.id}>
                  <td className="p-3 font-mono font-bold text-white">{b.batch_no}</td>
                  <td className="p-3 uppercase text-[10px] text-[#d4d4d8]">
                    {b.source_system} · {b.import_type}
                  </td>
                  <td className="p-3 text-[#a1a1aa]">{b.file_name}</td>
                  <td className="p-3 text-right tabular-nums text-emerald-400 font-semibold">
                    {b.imported_rows} / {b.total_rows}
                  </td>
                  <td className="p-3 text-[#a1a1aa]">{b.approved_by}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
