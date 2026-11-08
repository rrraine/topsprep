import type { Metadata } from 'next';

// The verification token arrives in this page's URL — never send it to anyone in a Referer header.
export const metadata: Metadata = { referrer: 'no-referrer' };

export default function VerifyEmailLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return children;
}
