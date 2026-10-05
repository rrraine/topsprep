'use client';

import Link from 'next/link';

/**
 * Admin accounts are provisioned out-of-band. The public auth registration endpoint intentionally
 * creates Student accounts only, so this page keeps the admin entry point explicit instead of
 * sending an admin through the Student registration flow.
 */
export default function AdminRegistrationPage(): React.JSX.Element {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-6 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-[#f3f4f6] bg-white p-8 text-center shadow">
        <p className="text-sm font-semibold tracking-[0.3px] text-[#f5b731]">TOPSPREP Admin</p>
        <h1 className="pt-3 font-heading text-2xl font-bold text-[#101828]">Admin registration</h1>
        <p className="pt-3 text-sm leading-6 text-[#667085]">
          Admin accounts are created by the TOPSPREP team. Ask an existing administrator to
          provision your account, then sign in with the credentials they provide.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex h-10 items-center justify-center rounded-lg bg-[#f5b731] px-5 text-sm font-semibold text-[#101828] hover:brightness-95"
        >
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
