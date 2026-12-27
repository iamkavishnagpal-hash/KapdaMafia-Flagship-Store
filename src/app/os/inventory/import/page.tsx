'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, FileSpreadsheet, Loader2 } from 'lucide-react';
import { OsShell } from '@/components/os-shell';
import { csvHeader, readCatalogCsv } from './csv';

type CatalogRows = ReturnType<typeof readCatalogCsv>;
type Totals = { rowCount: number; validRowCount: number; openingQty: number; openingValuePaise: number };
type Preview = {
  rows: Array<{ rowNumber: number; row: { sku: string; name: string } | null; errors: string[] }>;
  totals: Totals;
  canCommit: boolean;
  digest: string | null;
};
type PostedImport = { importId: string; totals: Totals; replayed: boolean };

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export default function InventoryImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState<{ source: CatalogRows; preview: Preview } | null>(null);
  const [posted, setPosted] = useState<PostedImport | null>(null);

  async function send(mode: 'preview' | 'commit') {
    if (!file || (mode === 'commit' && !review?.preview.digest)) return;
    setPending(true);
    setError('');
    try {
      if (file.size > 128 * 1024) throw new Error('Choose a CSV file smaller than 128 KB.');
      const source = mode === 'preview' ? readCatalogCsv(await file.text()) : review!.source;
      const response = await fetch('/api/business/v1/catalog/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, rows: source, ...(mode === 'commit' ? { digest: review!.preview.digest } : {}) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (data?.rows && data?.totals) setReview({ source, preview: data });
        throw new Error(data?.error || 'The import could not reach the private workspace. Try again.');
      }
      if (mode === 'preview') {
        setReview({ source, preview: data });
      } else {
        setPosted(data);
        setReview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The import could not be completed.');
    } finally {
      setPending(false);
    }
  }

  return (
    <OsShell title="Import catalog" subtitle="Validate new SKUs and opening stock for the selected business and location.">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link href="/os/inventory" className="os-btn-secondary inline-flex min-h-11 items-center gap-2 text-sm">
          <ArrowLeft className="size-4" aria-hidden="true" /> Inventory
        </Link>
        <section className="os-hardware-card">
          <div className="os-hardware-inner grid gap-6 p-5 sm:p-7 md:grid-cols-[1fr_1.2fr]">
            <div>
              <FileSpreadsheet className="mb-3 size-6 text-[var(--sage-accent)]" aria-hidden="true" />
              <h2 className="text-xl">Catalog CSV</h2>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                One row per SKU, up to 100 rows. Use paise for prices, basis points for GST, and whole units for opening stock.
              </p>
              <a className="mt-2 inline-flex min-h-11 items-center font-semibold text-[var(--ink-primary)] underline underline-offset-4"
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(csvHeader + '\r\n')}`} download="bella-catalog-template.csv">
                Download CSV template
              </a>
            </div>
            <form className="self-center space-y-3" onSubmit={(event) => { event.preventDefault(); void send('preview'); }}>
              <label htmlFor="catalog-csv" className="block text-sm font-semibold">Choose CSV file</label>
              <input id="catalog-csv" type="file" accept=".csv,text/csv" disabled={pending}
                className="block min-h-11 w-full rounded-md border border-[var(--line-border)] px-2 py-2 text-sm file:mr-3 file:font-semibold"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setReview(null);
                  setPosted(null);
                  setError('');
                }} />
              <button type="submit" className="os-btn-primary min-h-11 w-full sm:w-auto" disabled={!file || pending || !!posted}>
                {pending && !review && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
                Preview import
              </button>
            </form>
          </div>
        </section>
        {error && <p role="alert" className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger)]">{error}</p>}
        {review && (
          <section className="os-panel space-y-4 p-5" aria-labelledby="import-review">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="import-review" className="text-lg">Review opening stock</h2>
              <p role="status" className="text-sm text-[var(--ink-secondary)]">
                {review.preview.totals.validRowCount} of {review.preview.totals.rowCount} rows ready
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-4 border-y border-[var(--line-border)] py-4">
              <div><dt className="text-xs text-[var(--ink-secondary)]">Opening units</dt><dd className="mt-1 font-mono text-lg">{review.preview.totals.openingQty}</dd></div>
              <div><dt className="text-xs text-[var(--ink-secondary)]">Opening valuation</dt><dd className="mt-1 font-mono text-lg">{inr.format(review.preview.totals.openingValuePaise / 100)}</dd></div>
            </dl>
            <ul className="max-h-72 divide-y divide-[var(--line-border)] overflow-auto">
              {review.preview.rows.map(({ rowNumber, row, errors }) => (
                <li key={rowNumber} className="flex flex-wrap gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="font-mono text-xs text-[var(--ink-secondary)]">Row {rowNumber}</span>
                  {row && <span className="min-w-0 break-words font-semibold">{row.sku} · {row.name}</span>}
                  <span className={errors.length ? 'text-[var(--status-danger)]' : 'text-[var(--ink-secondary)]'}>
                    {errors.length ? errors.join(' ') : 'Ready'}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="os-btn-primary min-h-11" disabled={!review.preview.canCommit || pending}
              onClick={() => void send('commit')}>
              {pending && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
              Post catalog and stock
            </button>
          </section>
        )}
        {posted && (
          <section className="os-panel p-5" role="status">
            <h2 className="flex items-center gap-2 text-lg"><CheckCircle2 className="size-5 text-[var(--sage-accent)]" aria-hidden="true" /> Import posted</h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)]">
              {posted.totals.validRowCount} SKUs and {posted.totals.openingQty} opening units recorded.
            </p>
            <p className="mt-2 break-all font-mono text-xs text-[var(--ink-secondary)]">{posted.importId}</p>
            <Link href="/os/inventory" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">View stock balances</Link>
          </section>
        )}
      </div>
    </OsShell>
  );
}
