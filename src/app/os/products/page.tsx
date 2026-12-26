'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { OsShell } from '@/components/os-shell';
import { Search, Loader2, ArrowRight } from 'lucide-react';

interface ProductRow {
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
  availableQty: number;
}

function fmtInr(paise: number): string {
  return `₹${Math.floor(Math.abs(paise) / 100).toLocaleString('en-IN')}.${String(Math.abs(paise) % 100).padStart(2, '0')}`;
}

export default function ProductsPage() {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/business/v1/catalog', { cache: 'no-store' });
        if (res.ok) {
          const d = await res.json();
          setRows(d.items || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const brands = ['ALL', ...Array.from(new Set(rows.map((r) => r.brandLabel)))];
  const filtered = rows.filter((r) => {
    const matchesBrand = brandFilter === 'ALL' || r.brandLabel === brandFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      r.sku.toLowerCase().includes(q) ||
      r.itemName.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q);
    return matchesBrand && matchesQ;
  });

  return (
    <OsShell
      title="Catalog & Merchandising"
      subtitle="Live multi-brand SKU matrix with GST slabs, HSN codes, and gross margin visibility."
      actions={
        <Link href="/os/inventory" className="os-btn-primary text-xs">
          <span>Manage Stock &amp; Add SKU</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
      <div className="space-y-4 max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#839188]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, product, category..."
              className="w-full h-10 pl-9 pr-3 text-xs bg-white border border-[#E5E2DA] rounded-lg"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {brands.map((b) => (
              <button
                key={b}
                onClick={() => setBrandFilter(b)}
                className={`px-3 h-10 rounded-lg text-xs font-semibold border transition-colors ${
                  brandFilter === b
                    ? 'bg-[#171E1A] text-white border-[#171E1A]'
                    : 'bg-white text-[#525E57] border-[#E5E2DA] hover:border-[#5A7360]'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-[#839188]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5A7360]" />
            <span>Loading catalog...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((p) => {
              const marginPct =
                p.unitPricePaise > 0
                  ? Math.round(((p.unitPricePaise - p.unitCostPaise) / p.unitPricePaise) * 100)
                  : 0;
              return (
                <div key={p.variantId} className="os-panel p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="os-pill os-pill-neutral text-[9.5px]">{p.brandLabel}</span>
                      <span className="font-mono text-[10px] text-[#839188]">{p.sku}</span>
                    </div>
                    <h3 className="text-sm font-bold text-[#1B221E] mt-2">{p.itemName}</h3>
                    <p className="text-xs text-[#525E57] mt-0.5">{p.variantLabel} • {p.category}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#EFECE5] text-xs">
                    <div>
                      <span className="text-[10px] text-[#839188] block uppercase font-mono">Price</span>
                      <span className="font-mono font-bold text-[#1B221E]">{fmtInr(p.unitPricePaise)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#839188] block uppercase font-mono">Margin</span>
                      <span className="font-mono font-bold text-[#266842]">{marginPct}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#839188] block uppercase font-mono">GST</span>
                      <span className="font-mono text-[#525E57]">{p.gstRateBps / 100}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </OsShell>
  );
}
