import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { AdminShell } from '@/components/admin/admin-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function AdminOverview() {
  const ctx = await requireAdmin();
  if (!ctx) notFound();

  const [{ count: userCount }, { count: portfolioCount }, { count: publishedCount }, { count: offerCount }, { count: pmCount }, { count: threadCount }] =
    await Promise.all([
      ctx.admin.from('profiles').select('id', { count: 'exact', head: true }),
      ctx.admin.from('portfolios').select('id', { count: 'exact', head: true }),
      ctx.admin.from('portfolios').select('id', { count: 'exact', head: true }).eq('is_published', true),
      ctx.admin.from('offers').select('id', { count: 'exact', head: true }),
      ctx.admin.from('payment_methods').select('id', { count: 'exact', head: true }),
      ctx.admin.from('board_threads').select('id', { count: 'exact', head: true }),
    ]);

  const stats = [
    { label: 'Users', value: userCount ?? 0, href: '/admin/users' },
    { label: 'Portfolios', value: portfolioCount ?? 0, href: '/directory' },
    { label: 'Published', value: publishedCount ?? 0, href: '/directory' },
    { label: 'Offers', value: offerCount ?? 0, href: '/admin/offers' },
    { label: 'Payment methods', value: pmCount ?? 0, href: '/admin/payment-methods' },
    { label: 'Board threads', value: threadCount ?? 0, href: '/board' },
  ];

  return (
    <AdminShell title="Admin dashboard">
      <p className="mb-4 text-sm text-muted-foreground">
        Signed in as <strong>{ctx.user.email}</strong>. Manage offers, payment methods (PayPal, bank…), and users.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="block">
            <Card className="transition-shadow hover:shadow-md">
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle></CardHeader>
              <CardContent><div className="text-3xl font-bold">{s.value}</div></CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
