export type Measurement = { size: string; chestWidthCm: number; lengthCm: number };
export function suggestSize(measurements: Measurement[], width: number): Measurement | undefined {
  if (!Number.isFinite(width) || width <= 0 || width > 200) return undefined;
  return [...measurements].filter(m => m.chestWidthCm >= width).sort((a,b) => a.chestWidthCm-b.chestWidthCm)[0];
}
