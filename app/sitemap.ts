import type { Metadata } from 'next';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default function Sitemap() {
  return null;
}

interface PortfolioRow {
  subdomain: string;
  custom_domain: string | null;
  custom_domain_verified: boolean;
}

export async function generateSitemap(): Promise<Array<{ url: string; lastModified?: string }>> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://ouag.codes';
  const routes = ['', '/directory', '/board', '/pricing', '/dashboard', '/signup', '/login'];

  const admin = createSupabaseAdminClient();
  const tenantUrls: Array<{ url: string }> = [];
  if (admin) {
    const { data } = await admin.from('portfolios').select('subdomain, custom_domain, custom_domain_verified').eq('is_published', true);
    for (const p of (data ?? [])) {
      const row = p as PortfolioRow;
      const host = row.custom_domain_verified && row.custom_domain
        ? `https://${row.custom_domain}`
        : `${base}/${row.subdomain}`;
      tenantUrls.push({ url: host });
    }
  }

  return [
    ...routes.map((r) => ({ url: `${base}${r}`, lastModified: new Date().toISOString() })),
    ...tenantUrls.map((t) => ({ url: t.url, lastModified: new Date().toISOString() })),
  ];
}
