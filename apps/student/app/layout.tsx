import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

// Sour Gummy is loaded only for the "pebble" wordmark (Standards §3.1 — MUST NOT be used for
// anything else). `PbWordmark` (packages/ui) reads this variable by name.
const sourGummy = localFont({
  src: './fonts/SourGummy-Black.ttf',
  variable: '--font-sour-gummy',
  weight: '900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pebble — Sign In',
  description: 'AI-adaptive TOPCIT exam-prep reviewer for Filipino BSIT/BSCS students.',
};

// Runs before paint so the first frame already has the right theme — avoids a flash of the
// wrong palette while React hydrates. `useTheme` (lib/hooks/use-theme.ts) reads the `data-theme`
// attribute this sets; keep both reading the same `localStorage` key.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var dark = window.localStorage.getItem('pebble-dark') === '1';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${sourGummy.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
