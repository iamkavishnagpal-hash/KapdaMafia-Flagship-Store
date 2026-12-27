/** Server-side credential-bearing requests must never follow redirects. */
export function privateFetch(input: string | URL, init: RequestInit = {}) {
  return fetch(input, { ...init, redirect: 'error' });
}

/** Supabase is configured as an origin, with loopback HTTP allowed only in development. */
export function backendOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = process.env.NODE_ENV === 'development' && url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!local && url.protocol !== 'https:') || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch { return null; }
}
