import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import { AdminShell } from '@/components/admin/admin-shell';
import { PaymentMethodManager } from '@/components/admin/payment-method-manager';
import type { PaymentMethod } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function AdminPaymentMethodsPage() {
  const ctx = await requireAdmin();
  if (!ctx) notFound();

  const { data } = await ctx.admin
    .from('payment_methods')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  return (
    <AdminShell title="Payment methods">
      <p className="mb-4 text-sm text-muted-foreground">
        Accepted ways to pay, shown on <a href="/pricing" className="underline">/pricing</a>. <strong>PayPal</strong> works
        end-to-end: enter your PayPal business email and priced offers get a real PayPal Buy-Now checkout button. (Payment
        isn&apos;t verified back to the app automatically.)
      </p>
      <PaymentMethodManager initial={(data ?? []) as PaymentMethod[]} />
    </AdminShell>
  );
}
