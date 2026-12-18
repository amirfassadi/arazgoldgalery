import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async rewrites() {
    const origin = process.env.ARAZ_BFF_ORIGIN?.trim().replace(/\/+$/, '');
    if (!origin) return [];
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error('ARAZ_BFF_ORIGIN must be an absolute http(s) URL.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('ARAZ_BFF_ORIGIN must use http or https.');
    }
    return [{
      source: '/bff/public/pieces/:businessId/:code',
      destination: `${origin}/bff/public/pieces/:businessId/:code`,
    }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        {key: 'Referrer-Policy', value: 'no-referrer'},
        {key: 'X-Content-Type-Options', value: 'nosniff'},
      ],
    }];
  },
};

export default nextConfig;
