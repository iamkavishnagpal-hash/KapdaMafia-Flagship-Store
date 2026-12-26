/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  distDir: process.env.KM_NEXT_DIST_DIR || '.next',
  async redirects() {
    return [
      { source: '/shop', destination: '/collection', permanent: false },
      { source: '/shoes', destination: '/collection?world=shoes', permanent: false }
    ];
  }
};
export default nextConfig;

