import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { Providers } from './providers';
import { THEME_INIT_SCRIPT } from './constants/theme.constant';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

/** Wordmark only. SIL Open Font License, see `fonts/SourGummy-OFL.txt`. */
const sourGummy = localFont({
  src: './fonts/SourGummy-Black.ttf',
  variable: '--font-sour-gummy',
  weight: '900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pebble Admin',
  description: 'Admin panel for Pebble content authoring, review queue, and student analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} ${sourGummy.variable} h-full antialiased`}
    >
      <head>
        {/* Applies a saved dark theme before first paint. See `lib/theme.ts`. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-pb-surface font-sans text-pb-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
