'use client';

import { PB_BUTTON_BASE, PB_BUTTON_SIZE, PB_BUTTON_VARIANT } from '@topsprep/ui';
import Link from 'next/link';
import { AdminAuthLayout } from '../_components/auth/AdminAuthLayout';

/**
 * Admin accounts are provisioned out-of-band. The public auth registration endpoint intentionally
 * creates Student accounts only, so this page keeps the admin entry point explicit instead of
 * sending an admin through the Student registration flow.
 */
export default function AdminRegistrationPage(): React.JSX.Element {
  return (
    <AdminAuthLayout>
      <h1 className="text-center text-[32px] leading-tight font-bold tracking-[-0.02em] sm:text-[38px]">
        Admin <span className="rounded bg-pb-green-100 px-1.5 text-pb-green-700">registration</span>
      </h1>
      <p className="mx-auto mt-4 mb-9 max-w-[320px] text-center text-[13px] leading-relaxed text-pb-muted text-pretty">
        Admin accounts are created by the Pebble team. Ask an existing administrator to provision
        your account, then sign in with the credentials they provide.
      </p>
      <Link
        href="/"
        className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.primary} w-full font-semibold hover:text-pb-surface`}
      >
        Back to sign in
      </Link>
    </AdminAuthLayout>
  );
}
