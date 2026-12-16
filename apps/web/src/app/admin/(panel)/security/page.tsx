import type { Metadata } from 'next';
import Security from '@/components/admin/Security';
import { requireAdminPage } from '@/server/admin';

export const metadata: Metadata = { title: 'Security' };

export default async function Page() {
  await requireAdminPage();
  return <Security />;
}
