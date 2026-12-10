import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';
const apiOrigin = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333';
// `QuestionContextView` resolves a legacy site-relative context image against the Student app's
// own origin (pre-B2 bulk-imported questions still carry one) — that app, not this one, serves it.
const studentAppOrigin = process.env.NEXT_PUBLIC_STUDENT_APP_URL ?? 'http://localhost:3000';

/**
 * Content-Security-Policy for the whole app. The point is to limit where a script can *send*
 * things: `connect-src` only allows this app and the API, so even if an attacker ever got script
 * running here, they couldn't ship the (sessionStorage) access token to their own server.
 * `object-src`, `base-uri`, `form-action` and `frame-ancestors` close off plugin, <base>-hijack,
 * form-redirect and clickjacking tricks. `'unsafe-inline'` stays on `script-src` because the
 * theme-init inline script in `app/layout.tsx` and Next's own bootstrap scripts are inline; moving
 * to per-request nonces is the follow-up that would let us drop it. `'unsafe-eval'` is dev-only
 * (React/Next fast refresh needs it).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // Content Bank context-block images are proxied through the API's own origin
  // (`storage/storage.controller.ts`), and a legacy relative-path one resolves against the
  // Student app's origin (`QuestionContextView`) — neither is this app's own origin.
  `img-src 'self' data: blob: ${apiOrigin} ${studentAppOrigin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin}${isDev ? ' ws: wss:' : ''}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Embedded draw.io canvas (packages/ui DrawioCanvas); the iframe's own requests follow its own CSP.
  'frame-src https://embed.diagrams.net',
  "frame-ancestors 'none'",
].join('; ');

// Report-only by default: the browser logs "Refused to ..." violations in the console but blocks
// nothing, so a missed source can't break the app. Open every page once, confirm the console is
// clean, then set CSP_ENFORCE=true (build-time env var on Vercel) to start blocking for real.
const cspHeaderName =
  process.env.CSP_ENFORCE === 'true'
    ? 'Content-Security-Policy'
    : 'Content-Security-Policy-Report-Only';

const securityHeaders = [
  { key: cspHeaderName, value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // HTTPS-only for two years. Browsers ignore this over plain http://localhost, so it is safe in dev.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  transpilePackages: ['@topsprep/ui', '@topsprep/types'],
  // The password-reset token arrives in /reset-password's URL — keep it out of Referer headers
  // (the page also sets <meta name="referrer"> and strips the token from the address bar). Listed
  // after the catch-all so its stricter Referrer-Policy wins for that one path.
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/reset-password',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
    ];
  },
};

export default nextConfig;
