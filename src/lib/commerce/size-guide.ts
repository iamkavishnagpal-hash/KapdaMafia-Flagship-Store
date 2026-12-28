export type Measurement = { size: string; chestWidthCm: number; lengthCm: number };
export function suggestSize(measurements: Measurement[], width: number): Measurement | undefined {
  if (!Number.isFinite(width) || width <= 0 || width > 200) return undefined;
  return [...measurements].filter(m => Number.isFinite(m.chestWidthCm) && m.chestWidthCm > 0 && m.chestWidthCm <= 200 && m.chestWidthCm >= width)
    .sort((a,b) => a.chestWidthCm-b.chestWidthCm || a.size.localeCompare(b.size))[0];
}
export type FitPreference = 'match' | 'roomier' | 'closer';
// Width is the desired flat garment width. Body circumference requires user-supplied ease.
export function targetGarmentWidth(bodyChest: number, ease: number): number | undefined {
  if (!Number.isFinite(bodyChest) || bodyChest <= 0 || bodyChest > 400 ||
      !Number.isFinite(ease) || ease < 0 || ease > 200) return undefined;
  const width = (bodyChest + ease) / 2;
  return width <= 200 ? width : undefined;
}
export function suggestFit(measurements: Measurement[], width: number, preference: FitPreference): Measurement | undefined {
  if (!Number.isFinite(width) || width <= 0 || width > 200) return undefined;
  const valid = measurements.filter(m => Number.isFinite(m.chestWidthCm) && m.chestWidthCm > 0 && m.chestWidthCm <= 200);
  if (preference === 'match') return suggestSize(valid, width);
  if (preference === 'roomier') return valid.filter(m => m.chestWidthCm > width).sort((a,b) => a.chestWidthCm-b.chestWidthCm)[0];
  return valid.filter(m => m.chestWidthCm <= width).sort((a,b) => b.chestWidthCm-a.chestWidthCm)[0];
}
export type FootwearMeasurement = { size: string; footLengthCm: number };
export function suggestFootwear(measurements: FootwearMeasurement[], footLength: number): FootwearMeasurement | undefined {
  if (!Number.isFinite(footLength) || footLength <= 0 || footLength > 100) return undefined;
  return measurements.filter(m => Number.isFinite(m.footLengthCm) && m.footLengthCm >= footLength && m.footLengthCm <= 100)
    .sort((a,b) => a.footLengthCm-b.footLengthCm || a.size.localeCompare(b.size))[0];
}
