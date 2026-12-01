import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import { AdminShell } from '@/components/admin/admin-shell';
import { OfferManager } from '@/components/admin/offer-manager';
import type { Offer } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function AdminOffersPage() {
  const ctx = await requireAdmin();
  if (!ctx) notFound();

  const { data } = await ctx.admin.from('offers').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true });

  return (
    <AdminShell title="Offers">
      <p className="mb-4 text-sm text-muted-foreground">
        Admin-managed offers shown on <a href="/pricing" className="underline">/pricing</a>. The free tier stays available to
        everyone; offers are additive and no access is gated on payment automatically.
      </p>
      <OfferManager initial={(data ?? []) as Offer[]} />
    </AdminShell>
  );
}
