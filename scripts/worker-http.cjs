/* Credential-bearing worker requests must never follow redirects. */
function workerOrigin(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch { return null; }
}
function workerFetch(input, init, request = fetch) {
  return request(input, { ...init, redirect:'error' });
}
module.exports = { workerOrigin, workerFetch };
