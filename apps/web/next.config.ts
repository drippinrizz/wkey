import type { NextConfig } from 'next';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  transpilePackages: ['@wkey/templates', '@wkey/renderer'],
  serverExternalPackages: ['@napi-rs/canvas'],
  turbopack: { root: repoRoot },
  outputFileTracingRoot: repoRoot,
  // server-side exports need the font files inside the serverless bundle
  outputFileTracingIncludes: {
    '/api/**/*': ['./public/fonts/**/*', './public/template-assets/**/*'],
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: [...securityHeaders, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
      // hosted OBS browser sources must be embeddable and never cached stale
      { source: '/s/:token*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  async redirects() {
    return [{ source: '/play', destination: '/play/index.html', permanent: false }];
  },
};

export default nextConfig;
