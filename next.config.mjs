/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  distDir: process.env.KM_NEXT_DIST_DIR || '.next',
  async headers() {
    const routes = ['/', '/gateway', '/store/:path*', '/product/:path*', '/collection/:path*',
      '/cart', '/checkout', '/track-order', '/account', '/wishlist', '/bella',
      '/api/commerce/:path*', '/api/account/:path*'];
    const headers = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
    ];
    return routes.map(source => ({ source, headers }));
  },
  async redirects() {
    return [
      { source: '/shop', destination: '/collection', permanent: false },
      { source: '/shoes', destination: '/collection?world=shoes', permanent: false }
    ];
  }
};
export default nextConfig;

