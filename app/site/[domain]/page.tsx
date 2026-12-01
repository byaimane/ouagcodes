import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPortfolioView } from '@/lib/portfolio';
import { portfolioJsonLd, portfolioMetadata } from '@/lib/seo';
import { PortfolioTemplate } from '@/components/templates/portfolio-template';

// ISR: public portfolio pages regenerated at most hourly; pages load fast from cache.
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams(): Promise<Array<{ domain: string }>> {
  // We don't enumerate tenants at build time; render on demand + ISR.
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ domain: string }> }): Promise<Metadata> {
  const { domain } = await params;
  const view = await getPortfolioView(decodeURIComponent(domain));
  if (!view) return { title: 'Portfolio not found', robots: { index: false } };
  return portfolioMetadata(view);
}

export default async function SitePage({ params }: { params: Promise<{ domain: string }> }) {
  const { domain } = await params;
  const view = await getPortfolioView(decodeURIComponent(domain));
  if (!view) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        // structured data for SEO; content is JSON-stringified by us
        dangerouslySetInnerHTML={{ __html: portfolioJsonLd(view) }}
      />
      <PortfolioTemplate view={view} />
    </>
  );
}
