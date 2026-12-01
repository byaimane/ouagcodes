import { notFound } from 'next/navigation';
import { requireAdmin, listAdminUsers } from '@/lib/admin';
import { AdminShell } from '@/components/admin/admin-shell';
import { UserAdmin } from '@/components/admin/user-admin';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const ctx = await requireAdmin();
  if (!ctx) notFound();

  const users = await listAdminUsers(ctx.admin, { perPage: 200 });

  return (
    <AdminShell title="Users">
      <p className="mb-4 text-sm text-muted-foreground">
        Everyone who signed in. <strong>Ban</strong> blocks sign-in (24h or permanent), <strong>Delete</strong> removes the
        account + portfolio. You can't act on yourself.
      </p>
      <UserAdmin initial={users} currentUserId={ctx.user.id} />
    </AdminShell>
  );
}
