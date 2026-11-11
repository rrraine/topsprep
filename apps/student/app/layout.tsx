import type { Metadata } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import './globals.css';
import { Providers } from './providers';

// Sour Gummy is loaded only for the "pebble" wordmark (Standards §3.1 — MUST NOT be used for
// anything else). `PbWordmark` (packages/ui) reads this variable by name.
const sourGummy = localFont({
  src: './fonts/SourGummy-Black.ttf',
  variable: '--font-sour-gummy',
  weight: '900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pebble — TOPCIT Reviewer',
  description: 'AI-adaptive TOPCIT exam-prep reviewer for Filipino BSIT/BSCS students.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Pebble',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icon-192.png', sizes: '192x192' },
      { url: '/icon-512.png', sizes: '512x512' },
    ],
  },
};

// Runs before paint so the first frame already has the right theme — avoids a flash of the
// wrong palette while React hydrates. `useTheme` (lib/hooks/use-theme.ts) reads the `data-theme`
// attribute this sets; keep both reading the same `localStorage` key.
//
// Also sets `data-sidebar-collapsed` from the same-named localStorage key `PebbleStudentShell`
// uses. That shell has no shared layout across routes, so every page navigation mounts a fresh
// instance whose own `collapsed` state starts `false` and only syncs from storage a tick later —
// in practice that resync can land after the browser's first paint of the new page, so the
// sidebar visibly opens and snaps shut again on every navigation. This script runs once, here in
// the root `<html>` (which never unmounts across client-side navigations), so the attribute is
// already correct before any page's sidebar mounts; `pebble.css` sizes the collapsed sidebar off
// this attribute, not off that page's own render. `PebbleStudentShell.toggleCollapsed` updates
// this same attribute when the user actively collapses/expands, so it never goes stale mid-session.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var dark = window.localStorage.getItem('pebble-dark') === '1';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {}
  try {
    var collapsed = window.localStorage.getItem('pebble-sidebar-collapsed') === '1';
    document.documentElement.setAttribute('data-sidebar-collapsed', collapsed ? '1' : '0');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sourGummy.variable} h-full antialiased`}
      suppressHydrationWarning
      style={{ '--font-inter': '"Inter", system-ui, sans-serif' } as React.CSSProperties}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
