import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@topsprep/ui', '@topsprep/types'],
  // The password-reset token arrives in /reset-password's URL — keep it out of Referer headers
  // (the page also sets <meta name="referrer"> and strips the token from the address bar).
  async headers() {
    return [
      {
        source: '/reset-password',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
    ];
  },
};

export default nextConfig;
