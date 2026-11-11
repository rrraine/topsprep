import { AUTH_COOKIE_NAME, parseSessionRole } from '@topsprep/ui/session';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import localFont from 'next/font/local';
import Script from 'next/script';
import './globals.css';
import { Providers } from './providers';
import { THEME_INIT_SCRIPT } from './constants/theme.constant';

/** Wordmark only. SIL Open Font License, see `fonts/SourGummy-OFL.txt`. */
const sourGummy = localFont({
  src: './fonts/SourGummy-Black.ttf',
  variable: '--font-sour-gummy',
  weight: '900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pebble — Admin Sign In',
  description:
    'Admin panel for Pebble TOPCIT exam-prep reviewer content authoring, review queue, and student analytics.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Pebble Admin',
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

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.JSX.Element> {
  // Read here so the very first render already knows the role (see `useAdminRole`).
  const initialRole = parseSessionRole((await cookies()).get(AUTH_COOKIE_NAME)?.value);

  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${sourGummy.variable} h-full antialiased`}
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
      <body className="flex min-h-full flex-col bg-pb-surface font-sans text-pb-ink">
        {/* Applies a saved dark theme before first paint. See `lib/theme.ts`. */}
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <Providers initialRole={initialRole}>{children}</Providers>
      </body>
    </html>
  );
}
