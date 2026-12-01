import { requireAdminPage } from '@/lib/admin';
import { AdminShell } from '@/components/admin/admin-shell';
import { ChangePasswordForm } from '@/components/admin/change-password-form';

export const dynamic = 'force-dynamic';

export default async function AdminChangePasswordPage() {
  await requireAdminPage();
  return (
    <AdminShell title="Change password">
      <ChangePasswordForm />
    </AdminShell>
  );
}
