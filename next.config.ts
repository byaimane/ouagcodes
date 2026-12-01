import type { NextConfig } from 'next';

const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'ouag.codes';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // pdfkit needs its .afm/.ttf font data files from node_modules at runtime
  serverExternalPackages: ['pdfkit'],
  // Public portfolio pages are rendered on demand + ISR; allow cross-origin images from Git providers.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'github.com' },
      { protocol: 'https', hostname: 'gitlab.com' },
      { protocol: 'https', hostname: 'secure.gravatar.com' },
      { protocol: 'https', hostname: '*.gitlab.com' },
    ],
  },
  async headers() {
    return [
      {
        // Let tenant subdomains embed their own portfolio; keep the app itself safe.
        source: '/site/:path*',
        headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }],
      },
      {
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
  // `rootDomain` is read at runtime in middleware; exposed here for server bundles.
  env: { OUAG_ROOT_DOMAIN: rootDomain },
};

export default nextConfig;
