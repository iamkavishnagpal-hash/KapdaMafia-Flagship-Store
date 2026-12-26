// Exact integer-paise monetary & GST engine.
// Zero floating-point arithmetic is permitted in quote, invoice, or GL posting math.

export type TaxMode = 'INCLUSIVE' | 'EXCLUSIVE';
export type SupplyType = 'INTRA_STATE' | 'INTER_STATE';

export interface PricedLineInput {
  variantId: string;
  sku: string;
  name: string;
  hsnSac: string;
  unitPricePaise: number;
  qty: number;
  discountPaise?: number;
  gstRateBps: number; // basis points: 500 = 5%, 1200 = 12%, 1800 = 18%
  taxMode: TaxMode;
  unitCostPaise: number;
}

export interface ComputedLine {
  variantId: string;
  sku: string;
  name: string;
  hsnSac: string;
  qty: number;
  unitPricePaise: number;
  grossLinePaise: number;
  discountPaise: number;
  taxableValuePaise: number;
  gstRateBps: number;
  taxMode: TaxMode;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxTotalPaise: number;
  lineTotalPaise: number;
  costTotalPaise: number;
}

export interface ComputedTotals {
  lines: ComputedLine[];
  supplyType: SupplyType;
  grossSubtotalPaise: number;
  totalDiscountPaise: number;
  taxableTotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  taxTotalPaise: number;
  rawGrandTotalPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  totalCostPaise: number;
  taxBreakdown: Array<{
    gstRateBps: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    taxTotalPaise: number;
  }>;
}

function assertNonNegativeInt(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid monetary/quantity integer for ${label}: ${value}`);
  }
}

export function roundHalfUp(numerator: bigint, denominator: bigint): number {
  if (denominator <= BigInt(0)) {
    throw new Error('Denominator must be positive');
  }
  const neg = (numerator < BigInt(0)) !== (denominator < BigInt(0));
  const absNum = numerator < BigInt(0) ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const rounded = remainder * BigInt(2) >= denominator ? quotient + BigInt(1) : quotient;
  return Number(neg ? -rounded : rounded);
}

export function computeLine(input: PricedLineInput, supplyType: SupplyType): ComputedLine {
  assertNonNegativeInt(input.unitPricePaise, 'unitPricePaise');
  assertNonNegativeInt(input.qty, 'qty');
  if (input.qty === 0) throw new Error(`Quantity must be positive for SKU ${input.sku}`);
  assertNonNegativeInt(input.gstRateBps, 'gstRateBps');
  assertNonNegativeInt(input.unitCostPaise, 'unitCostPaise');

  const grossLinePaise = input.unitPricePaise * input.qty;
  const discountPaise = input.discountPaise ?? 0;
  assertNonNegativeInt(discountPaise, 'discountPaise');
  if (discountPaise > grossLinePaise) {
    throw new Error(`Discount (${discountPaise}) exceeds gross line (${grossLinePaise}) for ${input.sku}`);
  }

  const netAfterDiscountPaise = grossLinePaise - discountPaise;
  let taxableValuePaise: number;
  let taxTotalPaise: number;
  let lineTotalPaise: number;

  if (input.gstRateBps === 0) {
    taxableValuePaise = netAfterDiscountPaise;
    taxTotalPaise = 0;
    lineTotalPaise = netAfterDiscountPaise;
  } else if (input.taxMode === 'INCLUSIVE') {
    // taxable = round(net * 10000 / (10000 + rateBps)), tax = net - taxable
    taxableValuePaise = roundHalfUp(
      BigInt(netAfterDiscountPaise) * BigInt(10000),
      BigInt(10000 + input.gstRateBps)
    );
    taxTotalPaise = netAfterDiscountPaise - taxableValuePaise;
    lineTotalPaise = netAfterDiscountPaise;
  } else {
    // EXCLUSIVE: tax = round(net * rateBps / 10000), total = net + tax
    taxableValuePaise = netAfterDiscountPaise;
    taxTotalPaise = roundHalfUp(
      BigInt(netAfterDiscountPaise) * BigInt(input.gstRateBps),
      BigInt(10000)
    );
    lineTotalPaise = taxableValuePaise + taxTotalPaise;
  }

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  if (supplyType === 'INTRA_STATE') {
    cgstPaise = Math.floor(taxTotalPaise / 2);
    sgstPaise = taxTotalPaise - cgstPaise; // guarantees cgst + sgst === taxTotal
  } else {
    igstPaise = taxTotalPaise;
  }

  const costTotalPaise = input.unitCostPaise * input.qty;

  return {
    variantId: input.variantId,
    sku: input.sku,
    name: input.name,
    hsnSac: input.hsnSac,
    qty: input.qty,
    unitPricePaise: input.unitPricePaise,
    grossLinePaise,
    discountPaise,
    taxableValuePaise,
    gstRateBps: input.gstRateBps,
    taxMode: input.taxMode,
    cgstPaise,
    sgstPaise,
    igstPaise,
    taxTotalPaise,
    lineTotalPaise,
    costTotalPaise,
  };
}

export function computeTotals(
  inputs: PricedLineInput[],
  supplyType: SupplyType = 'INTRA_STATE',
  enableNearestRupeeRounding = true
): ComputedTotals {
  if (inputs.length === 0) {
    throw new Error('At least one line item is required');
  }

  const lines = inputs.map((item) => computeLine(item, supplyType));
  const grossSubtotalPaise = lines.reduce((sum, l) => sum + l.grossLinePaise, 0);
  const totalDiscountPaise = lines.reduce((sum, l) => sum + l.discountPaise, 0);
  const taxableTotalPaise = lines.reduce((sum, l) => sum + l.taxableValuePaise, 0);
  const cgstTotalPaise = lines.reduce((sum, l) => sum + l.cgstPaise, 0);
  const sgstTotalPaise = lines.reduce((sum, l) => sum + l.sgstPaise, 0);
  const igstTotalPaise = lines.reduce((sum, l) => sum + l.igstPaise, 0);
  const taxTotalPaise = lines.reduce((sum, l) => sum + l.taxTotalPaise, 0);
  const rawGrandTotalPaise = lines.reduce((sum, l) => sum + l.lineTotalPaise, 0);
  const totalCostPaise = lines.reduce((sum, l) => sum + l.costTotalPaise, 0);

  // Verify internal line sum identity
  if (taxableTotalPaise + taxTotalPaise !== rawGrandTotalPaise) {
    throw new Error('Tax math invariant violated: taxable + tax !== rawGrandTotal');
  }
  if (cgstTotalPaise + sgstTotalPaise + igstTotalPaise !== taxTotalPaise) {
    throw new Error('Tax split invariant violated: cgst + sgst + igst !== taxTotal');
  }

  let grandTotalPaise = rawGrandTotalPaise;
  let roundOffPaise = 0;
  if (enableNearestRupeeRounding) {
    const roundedRupees = Math.round(rawGrandTotalPaise / 100);
    grandTotalPaise = roundedRupees * 100;
    roundOffPaise = grandTotalPaise - rawGrandTotalPaise;
  }

  const slabMap = new Map<
    number,
    { gstRateBps: number; taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; taxTotalPaise: number }
  >();
  for (const l of lines) {
    const prev = slabMap.get(l.gstRateBps) ?? {
      gstRateBps: l.gstRateBps,
      taxablePaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      taxTotalPaise: 0,
    };
    prev.taxablePaise += l.taxableValuePaise;
    prev.cgstPaise += l.cgstPaise;
    prev.sgstPaise += l.sgstPaise;
    prev.igstPaise += l.igstPaise;
    prev.taxTotalPaise += l.taxTotalPaise;
    slabMap.set(l.gstRateBps, prev);
  }

  const taxBreakdown = Array.from(slabMap.values()).sort((a, b) => a.gstRateBps - b.gstRateBps);

  return {
    lines,
    supplyType,
    grossSubtotalPaise,
    totalDiscountPaise,
    taxableTotalPaise,
    cgstTotalPaise,
    sgstTotalPaise,
    igstTotalPaise,
    taxTotalPaise,
    rawGrandTotalPaise,
    roundOffPaise,
    grandTotalPaise,
    totalCostPaise,
    taxBreakdown,
  };
}

export function formatInr(paise: number): string {
  const isNeg = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const formatted = `${rupees.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
  return `${isNeg ? '-' : ''}₹${formatted}`;
}

export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? Number(rupees) : rupees;
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(num * 100);
}
