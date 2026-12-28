'use client';

import { useState } from 'react';
import { Printer, X, MessageCircle, FileText, Receipt } from 'lucide-react';
import type { BusinessProfileSettings, OsInvoice } from '@/lib/os-db/types';

const inr = (n: number) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function InvoicePrintModal({
  invoice,
  profile,
  onClose,
}: {
  invoice: OsInvoice;
  profile: BusinessProfileSettings;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<'a4' | 'thermal'>('a4');

  const whatsappText = encodeURIComponent(
    `*${profile.trade_name}*\nTax Invoice: *${invoice.invoice_no}*\nDate: ${new Date(invoice.created_at).toLocaleDateString('en-IN')}\nCustomer: ${invoice.customer_name}\nTotal: *₹${invoice.grand_total.toLocaleString('en-IN')}*\nStatus: ${invoice.payment_status.toUpperCase()}\n\nTrack / View: https://kapdamafia.vercel.app/track-order?order=${encodeURIComponent(invoice.invoice_no)}`
  );
  const waPhone = invoice.customer_phone.replace(/\D/g, '');
  const waUrl = `https://wa.me/${waPhone.length === 10 ? '91' + waPhone : waPhone}?text=${whatsappText}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 overflow-y-auto print:static print:bg-white print:p-0">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #km-print-sheet, #km-print-sheet * { visibility: visible; }
          #km-print-sheet { position: absolute; left: 0; top: 0; width: 100%; background: #fff !important; color: #000 !important; box-shadow: none !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="w-full max-w-4xl bg-[#111114] border border-[#27272a] shadow-2xl overflow-hidden print:border-0 print:max-w-none print:bg-white">
        {/* Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#27272a] bg-[#09090b]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFormat('a4')}
              className={`px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 border cursor-pointer ${
                format === 'a4'
                  ? 'bg-white text-black border-white'
                  : 'bg-transparent text-[#a1a1aa] border-[#27272a] hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> A4 GST Tax Invoice
            </button>
            <button
              onClick={() => setFormat('thermal')}
              className={`px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 border cursor-pointer ${
                format === 'thermal'
                  ? 'bg-white text-black border-white'
                  : 'bg-transparent text-[#a1a1aa] border-[#27272a] hover:text-white'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" /> 80mm Thermal POS
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Bill
            </a>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#dc2626] hover:bg-[#b91c1c] text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              aria-label="Close invoice preview"
              className="p-1.5 text-[#a1a1aa] hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="p-4 sm:p-6 bg-[#18181b] flex justify-center overflow-y-auto max-h-[82vh] print:max-h-none print:p-0 print:bg-white">
          {format === 'a4' ? (
            <div
              id="km-print-sheet"
              className="w-full max-w-[794px] bg-white text-[#111] p-6 sm:p-8 text-xs leading-relaxed shadow"
            >
              {/* Header */}
              <div className="flex justify-between items-start border-b-2 border-[#111] pb-4 mb-4">
                <div>
                  <h2 className="text-xl font-black tracking-tight uppercase">{profile.trade_name}</h2>
                  <p className="text-[11px] text-[#444]">{profile.legal_name}</p>
                  <p className="text-[11px] text-[#444]">{profile.address}</p>
                  <p className="text-[11px] text-[#444]">
                    Phone: {profile.phone} · Email: {profile.email}
                  </p>
                  <p className="text-[11px] font-bold mt-1">GSTIN: {profile.gstin || 'UNREGISTERED'}</p>
                </div>
                <div className="text-right">
                  <span className="inline-block bg-[#111] text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest mb-2">
                    {invoice.doc_type === 'estimate' ? 'ESTIMATE / PROFORMA' : 'TAX INVOICE'}
                  </span>
                  <p className="font-bold text-sm">{invoice.invoice_no}</p>
                  <p className="text-[11px] text-[#444]">
                    Date: {new Date(invoice.created_at).toLocaleDateString('en-IN')}
                  </p>
                  <p className="text-[11px] text-[#444]">Place of Supply: {invoice.place_of_supply}</p>
                </div>
              </div>

              {/* Bill To */}
              <div className="grid grid-cols-2 gap-4 mb-4 p-3 bg-[#f8f8f8] border border-[#e4e4e7]">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#666] font-bold">Bill To</p>
                  <p className="font-bold text-sm">{invoice.customer_name}</p>
                  {invoice.customer_phone && <p>Ph: {invoice.customer_phone}</p>}
                  {invoice.customer_gstin && <p className="font-semibold">GSTIN: {invoice.customer_gstin}</p>}
                  {invoice.shipping_address?.line1 && (
                    <p className="text-[11px] text-[#444]">
                      {invoice.shipping_address.line1}, {invoice.shipping_address.city},{' '}
                      {invoice.shipping_address.state} {invoice.shipping_address.pincode}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-[#666] font-bold">Payment Details</p>
                  <p>
                    Mode: <strong className="uppercase">{invoice.payment_mode}</strong>
                  </p>
                  <p>
                    Status: <strong className="uppercase">{invoice.payment_status}</strong>
                  </p>
                  {profile.upi_id && <p className="text-[11px] text-[#444]">UPI ID: {profile.upi_id}</p>}
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full border-collapse mb-4 text-[11px]">
                <thead>
                  <tr className="bg-[#111] text-white text-left">
                    <th className="p-2">#</th>
                    <th className="p-2">Item & Size</th>
                    <th className="p-2">HSN</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Rate</th>
                    <th className="p-2 text-right">Taxable</th>
                    <th className="p-2 text-right">GST</th>
                    <th className="p-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item, idx) => {
                    const gstAmt = item.cgst_amount + item.sgst_amount + item.igst_amount;
                    return (
                      <tr key={idx} className="border-b border-[#e4e4e7]">
                        <td className="p-2">{idx + 1}</td>
                        <td className="p-2">
                          <div className="font-semibold">{item.name}</div>
                          <div className="text-[10px] text-[#666]">
                            Size: {item.size} · SKU: {item.sku}
                            {item.discount_pct > 0 ? ` · Disc ${item.discount_pct}%` : ''}
                          </div>
                        </td>
                        <td className="p-2 tabular-nums">{item.hsn_code}</td>
                        <td className="p-2 text-right tabular-nums">{item.qty}</td>
                        <td className="p-2 text-right tabular-nums">{inr(item.unit_price)}</td>
                        <td className="p-2 text-right tabular-nums">{inr(item.taxable_amount)}</td>
                        <td className="p-2 text-right tabular-nums">
                          {inr(gstAmt)} ({item.gst_rate}%)
                        </td>
                        <td className="p-2 text-right font-semibold tabular-nums">{inr(item.line_total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Totals & Tax Breakup */}
              <div className="grid grid-cols-2 gap-6 items-start">
                <div className="text-[10px] text-[#555] space-y-1 border border-[#e4e4e7] p-3">
                  <p className="font-bold text-[#111] uppercase">Terms & Conditions</p>
                  <p className="whitespace-pre-line">{profile.terms_and_conditions}</p>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span>Taxable Value</span>
                    <span className="tabular-nums">{inr(invoice.taxable_amount)}</span>
                  </div>
                  {invoice.is_interstate ? (
                    <div className="flex justify-between">
                      <span>IGST</span>
                      <span className="tabular-nums">{inr(invoice.igst_total)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span>CGST</span>
                        <span className="tabular-nums">{inr(invoice.cgst_total)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST</span>
                        <span className="tabular-nums">{inr(invoice.sgst_total)}</span>
                      </div>
                    </>
                  )}
                  {invoice.discount_total > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Total Discount</span>
                      <span className="tabular-nums">−{inr(invoice.discount_total)}</span>
                    </div>
                  )}
                  {invoice.round_off !== 0 && (
                    <div className="flex justify-between text-[#666]">
                      <span>Round Off</span>
                      <span className="tabular-nums">{invoice.round_off.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t-2 border-[#111] pt-2 text-base font-black">
                    <span>Grand Total</span>
                    <span className="tabular-nums">₹{invoice.grand_total.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[#444]">
                    <span>Paid: {inr(invoice.paid_amount)}</span>
                    <span>Balance Due: {inr(invoice.balance_due)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-4 border-t border-[#e4e4e7] flex justify-between items-end text-[10px] text-[#666]">
                <span>Customer Signature</span>
                <span className="font-bold text-[#111]">For {profile.trade_name} (Authorized Signatory)</span>
              </div>
            </div>
          ) : (
            /* 80mm Thermal POS Receipt */
            <div
              id="km-print-sheet"
              className="w-[302px] bg-white text-[#111] p-4 font-mono text-[11px] leading-snug shadow"
            >
              <div className="text-center border-b border-dashed border-[#111] pb-2 mb-2">
                <p className="font-bold text-sm uppercase">{profile.trade_name}</p>
                <p>{profile.address}</p>
                <p>Ph: {profile.phone}</p>
                {profile.gstin && <p className="font-bold">GSTIN: {profile.gstin}</p>}
              </div>
              <div className="border-b border-dashed border-[#111] pb-2 mb-2">
                <p>Bill: <strong>{invoice.invoice_no}</strong></p>
                <p>Date: {new Date(invoice.created_at).toLocaleString('en-IN')}</p>
                <p>Cust: {invoice.customer_name} {invoice.customer_phone}</p>
              </div>
              <div className="border-b border-dashed border-[#111] pb-2 mb-2 space-y-1.5">
                {invoice.items.map((item, i) => (
                  <div key={i}>
                    <div className="font-bold">{item.name} ({item.size})</div>
                    <div className="flex justify-between">
                      <span>{item.qty} × ₹{item.unit_price}</span>
                      <span>₹{item.line_total.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-b border-dashed border-[#111] pb-2 mb-2">
                <div className="flex justify-between">
                  <span>Taxable:</span><span>₹{invoice.taxable_amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST+SGST/IGST:</span>
                  <span>₹{(invoice.cgst_total + invoice.sgst_total + invoice.igst_total).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-1">
                  <span>TOTAL:</span><span>₹{invoice.grand_total.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>Paid ({invoice.payment_mode.toUpperCase()}):</span>
                  <span>₹{invoice.paid_amount.toFixed(2)}</span>
                </div>
              </div>
              <p className="text-center text-[10px]">Thank you for shopping at Kapda Mafia!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
