import type { Metadata } from 'next';
import Mail from '@/components/admin/Mail';
import { requireAdminPage } from '@/server/admin';

export const metadata: Metadata = { title: 'Mail' };

export default async function MailPage() {
  await requireAdminPage();
  return <Mail />;
}
