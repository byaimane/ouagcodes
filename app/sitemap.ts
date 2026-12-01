import { MetadataRoute } from 'next';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

interface PortfolioRow {
  subdomain: string;
  custom_domain: string | null;
  custom_domain_verified: boolean;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://ouag.codes';
  const routes = ['', '/directory', '/board', '/pricing', '/dashboard', '/signup', '/login'].map(
    (r) => ({ url: `${base}${r}`, lastModified: new Date().toISOString() }),
  );

  const admin = createSupabaseAdminClient();
  if (admin) {
    try {
      const { data } = await admin
        .from('portfolios')
        .select('subdomain, custom_domain, custom_domain_verified')
        .eq('is_published', true);
      for (const p of (data ?? [])) {
        const row = p as PortfolioRow;
        const host = row.custom_domain_verified && row.custom_domain
          ? `https://${row.custom_domain}`
          : `${base}/${row.subdomain}`;
        routes.push({ url: host, lastModified: new Date().toISOString() });
      }
    } catch {
      /* ignore — sitemap still valid without tenant URLs */
    }
  }

  return routes;
}
