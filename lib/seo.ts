import type { Metadata } from 'next';
import type { PortfolioView } from '@/types/portfolio';
import { APP_URL } from './env';

/** SEO metadata per user portfolio. */
export function portfolioMetadata(view: PortfolioView): Metadata {
  const { profile, portfolio, canonicalUrl, stats } = view;
  const name = profile.full_name || profile.username;
  const title = profile.headline ? `${name} — ${profile.headline}` : `${name} — Developer Portfolio`;
  const description =
    profile.bio?.trim() ||
    `${name}'s automated developer portfolio: ${stats.totalStars} stars across ${stats.totalRepos} repositories, ` +
      `top skills ${portfolio.skills.slice(0, 5).join(', ') || stats.languages.slice(0, 5).map((l) => l.name).join(', ')}. ` +
      `View projects, contribution stats, and a downloadable ATS-friendly technical CV.`;

  const images = profile.avatar_url ? [{ url: profile.avatar_url }] : undefined;

  return {
    title,
    description,
    applicationName: 'OUAGcodes',
    alternates: { canonical: canonicalUrl },
    keywords: [
      name,
      ...portfolio.skills.slice(0, 10),
      ...stats.languages.slice(0, 10).map((l) => l.name),
      'developer portfolio',
      'technical resume',
    ].filter(Boolean) as string[],
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'OUAGcodes',
      type: 'profile',
      images,
      username: profile.username,
    },
    twitter: { card: 'summary', title, description, images: profile.avatar_url ? [profile.avatar_url] : undefined },
    robots: portfolio.is_published ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/** JSON-LD structured data (schema.org Person) for portfolio pages. */
export function portfolioJsonLd(view: PortfolioView): string {
  const { profile, portfolio, canonicalUrl, stats } = view;
  const sameAs = Object.values(portfolio.social_links ?? {}).filter((v): v is string => typeof v === 'string' && v.length > 0);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.full_name || profile.username,
    url: canonicalUrl,
    image: profile.avatar_url ?? undefined,
    jobTitle: profile.headline ?? undefined,
    description: profile.bio ?? undefined,
    address: profile.location ? { '@type': 'Place', name: profile.location } : undefined,
    sameAs,
    knowsAbout: [...portfolio.skills, ...stats.languages.map((l) => l.name)].slice(0, 25),
    worksFor: undefined,
  };
  return JSON.stringify(ld);
}

export const APP_BASE_URL = APP_URL;
