import type { NextConfig } from 'next';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), display-capture=(), geolocation=()' },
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
    const hsts = process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : [];
    // Baseline CSP that doesn't require script nonces: no plugins, no <base> hijack, no framing by others.
    const csp = (frameAncestors: string) => ({ key: 'Content-Security-Policy', value: `base-uri 'self'; object-src 'none'; form-action 'self' https://checkout.stripe.com; frame-ancestors ${frameAncestors}` });
    return [
      // everything except hosted OBS sources: no cross-origin framing
      { source: '/((?!s/).*)', headers: [...securityHeaders, ...hsts, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, csp("'self'")] },
      { source: '/buddy', headers: [{ key:'Permissions-Policy', value:'camera=(), microphone=(self), display-capture=(), geolocation=()' }] },
      { source: '/buddies/speech/en-us-0.15.tar.gz', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // hosted OBS browser sources: embeddable (OBS, Streamlabs, dashboards) and never cached stale
      { source: '/s/:token*', headers: [...securityHeaders, ...hsts, csp('*'), { key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  async redirects() {
    return [{ source: '/play', destination: '/play/index.html', permanent: false }];
  },
};

export default nextConfig;
