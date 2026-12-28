import type { InvoiceItem } from './types';

export interface BillLineInput {
  product_id: string;
  sku: string;
  name: string;
  size: string;
  hsn_code: string;
  qty: number;
  unit_price: number;
  mrp: number;
  discount_pct?: number;
  gst_rate?: number;
}

export interface ComputedBill {
  items: InvoiceItem[];
  subtotal: number;
  discount_total: number;
  taxable_amount: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  round_off: number;
  grand_total: number;
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Computes GST-inclusive or GST-exclusive Indian retail billing totals.
 * Standard Indian apparel/footwear retail prices (MRP/selling price) are GST-inclusive:
 * taxable = gross / (1 + gst_rate / 100).
 */
export function computeGstBill(
  lines: BillLineInput[],
  options: { isInterstate?: boolean; extraDiscount?: number; taxInclusive?: boolean } = {}
): ComputedBill {
  const isInterstate = Boolean(options.isInterstate);
  const taxInclusive = options.taxInclusive !== false;
  const extraDiscount = Math.max(0, Number(options.extraDiscount) || 0);

  let subtotal = 0;
  let lineDiscountTotal = 0;
  let taxableSum = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const preItems = lines.map((line) => {
    const qty = Math.max(1, Math.floor(Number(line.qty) || 1));
    const unitPrice = Math.max(0, Number(line.unit_price) || 0);
    const discPct = Math.min(100, Math.max(0, Number(line.discount_pct) || 0));
    const gstRate = Math.max(0, Number(line.gst_rate ?? 5));

    const gross = r2(unitPrice * qty);
    const discAmt = r2((gross * discPct) / 100);
    const netLine = r2(gross - discAmt);

    subtotal = r2(subtotal + gross);
    lineDiscountTotal = r2(lineDiscountTotal + discAmt);

    return { line, qty, unitPrice, discPct, gstRate, netLine };
  });

  const netBeforeExtra = preItems.reduce((acc, x) => acc + x.netLine, 0);
  const cappedExtra = Math.min(extraDiscount, netBeforeExtra);
  const extraRatio = netBeforeExtra > 0 ? (netBeforeExtra - cappedExtra) / netBeforeExtra : 1;

  const items: InvoiceItem[] = preItems.map(({ line, qty, unitPrice, discPct, gstRate, netLine }) => {
    const adjustedNet = r2(netLine * extraRatio);
    let taxable = adjustedNet;
    let taxAmt = 0;

    if (gstRate > 0) {
      if (taxInclusive) {
        taxable = r2(adjustedNet / (1 + gstRate / 100));
        taxAmt = r2(adjustedNet - taxable);
      } else {
        taxAmt = r2((adjustedNet * gstRate) / 100);
      }
    }

    const cgst = isInterstate ? 0 : r2(taxAmt / 2);
    const sgst = isInterstate ? 0 : r2(taxAmt - cgst);
    const igst = isInterstate ? taxAmt : 0;
    const lineTotal = taxInclusive ? adjustedNet : r2(taxable + taxAmt);

    taxableSum = r2(taxableSum + taxable);
    cgstTotal = r2(cgstTotal + cgst);
    sgstTotal = r2(sgstTotal + sgst);
    igstTotal = r2(igstTotal + igst);

    return {
      product_id: line.product_id,
      sku: line.sku,
      name: line.name,
      size: line.size,
      hsn_code: line.hsn_code || '6109',
      qty,
      unit_price: unitPrice,
      mrp: Number(line.mrp) || unitPrice,
      discount_pct: discPct,
      gst_rate: gstRate,
      taxable_amount: taxable,
      cgst_amount: cgst,
      sgst_amount: sgst,
      igst_amount: igst,
      line_total: lineTotal,
    };
  });

  const exactGrand = r2(taxableSum + cgstTotal + sgstTotal + igstTotal);
  const roundedGrand = Math.round(exactGrand);
  const roundOff = r2(roundedGrand - exactGrand);

  return {
    items,
    subtotal,
    discount_total: r2(lineDiscountTotal + cappedExtra),
    taxable_amount: taxableSum,
    cgst_total: cgstTotal,
    sgst_total: sgstTotal,
    igst_total: igstTotal,
    round_off: roundOff,
    grand_total: roundedGrand,
  };
}
