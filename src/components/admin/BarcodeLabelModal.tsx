'use client';

import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { OsProduct } from '@/lib/os-db/types';

function renderBarcodeBars(code: string): string[] {
  const clean = (code || '890100000').replace(/[^0-9A-Za-z-]/g, '');
  const bars: string[] = ['101']; // start guard
  for (let i = 0; i < clean.length; i++) {
    const c = clean.charCodeAt(i);
    const bits = (c % 64).toString(2).padStart(6, '0');
    bars.push('1' + bits);
  }
  bars.push('101'); // end guard
  return bars;
}

function BarcodeSvg({ value }: { value: string }) {
  const pattern = renderBarcodeBars(value).join('');
  return (
    <svg viewBox={`0 0 ${pattern.length * 2} 36`} className="w-full h-9" aria-label={`Barcode ${value}`}>
      {pattern.split('').map((bit, i) =>
        bit === '1' ? <rect key={i} x={i * 2} y={0} width={2} height={36} fill="#111" /> : null
      )}
    </svg>
  );
}

export default function BarcodeLabelModal({
  products,
  onClose,
}: {
  products: OsProduct[];
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');
  const [size, setSize] = useState('M');
  const [copies, setCopies] = useState(6);

  const product = products.find((p) => p.id === selectedId) || products[0];
  if (!product) return null;

  const barcodeVal = product.barcode || product.sku || product.id;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #km-barcode-sheet, #km-barcode-sheet * { visibility: visible; }
          #km-barcode-sheet { position: absolute; left: 0; top: 0; width: 100%; background: #fff !important; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="w-full max-w-3xl bg-[#111114] border border-[#27272a] overflow-hidden print:border-0 print:bg-white">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#232329] bg-[#09090b]">
          <h3 className="text-sm font-bold text-white">Barcode Sticker & Label Generator</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-1.5 text-xs font-semibold bg-[#dc2626] hover:bg-[#b91c1c] text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" /> Print Labels
            </button>
            <button onClick={onClose} className="p-1 text-[#a1a1aa] hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 border-b border-[#232329] text-xs">
          <div>
            <label className="block text-[#a1a1aa] mb-1">Product</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Size Tag</label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              {Object.keys(product.stock || { M: 1 }).map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Copies</label>
            <input
              type="number"
              min={1}
              max={24}
              value={copies}
              onChange={(e) => setCopies(Math.min(24, Math.max(1, Number(e.target.value))))}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
        </div>

        <div id="km-barcode-sheet" className="p-6 bg-white text-[#111] grid grid-cols-2 sm:grid-cols-3 gap-4">
          {Array.from({ length: copies }).map((_, idx) => (
            <div key={idx} className="border border-dashed border-[#999] p-3 text-center space-y-1">
              <div className="text-[9px] font-black tracking-[0.2em] uppercase">KAPDA MAFIA</div>
              <div className="text-[11px] font-bold truncate">{product.name}</div>
              <div className="text-[10px] text-[#444]">
                SKU: {product.sku} · Size: <strong>{size}</strong>
              </div>
              <BarcodeSvg value={barcodeVal} />
              <div className="text-[9px] font-mono tracking-widest">{barcodeVal}</div>
              <div className="flex justify-between items-center pt-1 text-[10px] font-bold border-t border-[#e5e5e5]">
                <span>MRP: ₹{product.mrp}</span>
                <span>SELL: ₹{product.price}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
