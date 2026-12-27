/* Keep in sync with next.config.mjs. Unknown merchant hosts retain the original
   URL until explicitly added to the image optimizer allowlist. */
const hosts = new Set(['images.unsplash.com','res.cloudinary.com','www.powerlook.in','cdn.shopify.com','bunnyboss.in']);
export function responsiveMedia(src: string, sizes: string) {
  let eligible = /^\/(?:media|assets)\//.test(src);
  if (!eligible) {
    try { const url = new URL(src); eligible = url.protocol === 'https:' && hosts.has(url.hostname) && !url.port && !url.username && !url.password; }
    catch {}
  }
  if (!eligible || /\.svg(?:\?|$)/i.test(src)) return {};
  const srcSet = [256,384,640,750,1080,1920].map(width =>
    '/_next/image?url=' + encodeURIComponent(src) + '&w=' + width + '&q=75 ' + width + 'w').join(', ');
  return { srcSet, sizes };
}
