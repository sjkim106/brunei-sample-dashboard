import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  async redirects() {
    return [{ source: '/index.html', destination: '/disaster', permanent: true }];
  },
  // Never trace local original documents or local browser keys into deployments.
  outputFileTracingExcludes: { '*': ['./assets/ndmc-documents/**/*.pdf', './windy.local.json'] },
};
export default nextConfig;
