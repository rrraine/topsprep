import { notFound } from 'next/navigation';
import { PreviewRoleSwitch } from './_components/PreviewRoleSwitch';

/**
 * Development shortcut: `/preview/reviewer` shows the app the way an Admin reviewer sees it, and
 * `/preview/admin` switches back. It only flips the view cookie (the API still decides what any
 * account may do), and it 404s in production builds, so it can't be used on a deployed site.
 */
export default async function PreviewRolePage({
  params,
}: {
  params: Promise<{ role: string }>;
}): Promise<React.JSX.Element> {
  const { role } = await params;
  if (process.env.NODE_ENV === 'production' || (role !== 'admin' && role !== 'reviewer')) {
    notFound();
  }
  return <PreviewRoleSwitch role={role} />;
}
