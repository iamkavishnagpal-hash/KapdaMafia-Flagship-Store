export type StoreWorld = 'clothing' | 'shoes';

export function rememberStore(world: StoreWorld) {
  try { localStorage.setItem('km_preferred_store', world); } catch {}
  try {
    document.cookie = 'km_preferred_store=' + world + '; Path=/; Max-Age=31536000; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '');
  } catch {}
}
