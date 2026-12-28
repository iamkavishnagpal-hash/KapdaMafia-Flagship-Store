export function approvedServiceablePins(raw: string | undefined, approved: string | undefined) {
  if (approved !== 'true' || !raw || raw.length > 100000) return null;
  const pins = raw.split(',').map(pin => pin.trim());
  if (!pins.length || pins.length > 10000 || pins.some(pin => !/^[1-9][0-9]{5}$/.test(pin))) return null;
  return new Set(pins);
}

export function shippingForPin(pins: ReadonlySet<string>, fee: number, pin: unknown) {
  return typeof pin === 'string' && /^[1-9][0-9]{5}$/.test(pin) && pins.has(pin) ? fee : null;
}
