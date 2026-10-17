import type { Metadata } from 'next';

// The reset token arrives in this page's URL — never send it to anyone in a Referer header.
// (next.config.ts also sets the Referrer-Policy header for this route, covering requests made
// before this tag is parsed.)
export const metadata: Metadata = { referrer: 'no-referrer' };

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
