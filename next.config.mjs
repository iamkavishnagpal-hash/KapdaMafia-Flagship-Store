/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  distDir: process.env.KM_NEXT_DIST_DIR || '.next',
  serverExternalPackages: ['@libsql/client', 'pg'],
  async headers() {
    const routes = ['/', '/gateway', '/store/:path*', '/product/:path*', '/collection/:path*',
      '/cart', '/checkout', '/track-order', '/account', '/wishlist', '/bella',
      '/admin', '/admin/:path*', '/api/admin/:path*', '/api/storefront/:path*', '/api/webhooks/:path*',
      '/api/commerce/:path*', '/api/account/:path*'];
    const headers = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
    ];
    const preview = process.env.VERCEL_ENV === 'preview' || (process.env.NODE_ENV === 'development' && process.env.ENABLE_LOCAL_DESIGN_PREVIEW === 'true');
    const embeddedHeaders = headers.map(h => h.key === 'X-Frame-Options'
      ? { ...h, value: 'SAMEORIGIN' }
      : h.key === 'Content-Security-Policy'
        ? { ...h, value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" }
        : h);
    return [
      ...routes.map(source => ({ source, headers })),
      ...(preview ? ['/', '/store/:path*'].map(source => ({
        source, has: [{ type: 'query', key: 'study', value: '1' }], headers: embeddedHeaders
      })) : [])
    ];
  },
  async redirects() {
    return [
      { source: '/shop', destination: '/collection', permanent: false },
      { source: '/shoes', destination: '/collection?world=shoes', permanent: false }
    ];
  }
};
export default nextConfig;

