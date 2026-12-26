export type StoreProfile = {
  address: string; hours: string; mapUrl: string; imageUrl: string; imageAlt: string;
  pickup: boolean; localDelivery: boolean;
};

export function parseStoreProfile(env: Record<string, string | undefined>): StoreProfile | null {
  if (env.COMMERCE_STORE_PROFILE_APPROVED !== 'true') return null;
  const address = (env.COMMERCE_STORE_ADDRESS || '').trim().slice(0, 300);
  const hours = (env.COMMERCE_STORE_HOURS || '').trim().slice(0, 120);
  let mapUrl = '', imageUrl = '';
  try {
    const url = new URL(env.COMMERCE_STORE_MAP_URL || '');
    if (url.protocol === 'https:' && !url.username && !url.password &&
      (url.hostname === 'maps.app.goo.gl' || (['www.google.com','google.com'].includes(url.hostname) && url.pathname.startsWith('/maps')))) mapUrl = url.href;
  } catch {}
  try {
    const url = new URL(env.COMMERCE_STORE_IMAGE_URL || '');
    if (url.protocol === 'https:' && !url.username && !url.password && env.COMMERCE_STORE_IMAGE_ALT?.trim()) imageUrl = url.href;
  } catch {}
  const imageAlt = imageUrl ? (env.COMMERCE_STORE_IMAGE_ALT || '').trim().slice(0, 180) : '';
  const pickup = env.COMMERCE_STORE_PICKUP_APPROVED === 'true';
  const localDelivery = env.COMMERCE_STORE_LOCAL_DELIVERY_APPROVED === 'true';
  if (!address && !hours && !mapUrl && !imageUrl && !pickup && !localDelivery) return null;
  return { address, hours, mapUrl, imageUrl, imageAlt, pickup, localDelivery };
}
