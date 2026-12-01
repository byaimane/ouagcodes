import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServerUser } from '@/lib/supabase/server';
import { getPortfolioView } from '@/lib/portfolio';
import { getBlogPosts, getTestimonials } from '@/lib/portfolio-content';
import { getLikeStats, toggleLike, getFollowStats, isFollowing } from '@/lib/social';
import { portfolioJsonLd, portfolioMetadata } from '@/lib/seo';
import { PortfolioTemplate } from '@/components/templates/portfolio-template';
import { SkillsCloud } from '@/components/skills/skills-cloud';
import { BlogList } from '@/components/blog/blog-list';
import { Testimonials } from '@/components/testimonials/testimonials';
import { ContactForm } from '@/components/contact/contact-form';
import { FollowButton } from '@/components/social/follow-button';
import { LikeButton } from '@/components/social/like-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { User2, Star, Mail } from 'lucide-react';

// ISR: public portfolio pages regenerated at most hourly; pages load fast from cache.
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams(): Promise<Array<{ domain: string }>> {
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

  const [blog, testimonials] = await Promise.all([
    getBlogPosts(view.portfolio.id, true),
    getTestimonials(view.portfolio.id, true),
  ]);
  const { user } = await getServerUser();
  const isLoggedIn = Boolean(user);
  const isOwner = isLoggedIn && user?.id === view.portfolio.user_id;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: portfolioJsonLd(view) }}
      />
      <PortfolioTemplate view={view} />

      {/* Social + content sections below the template */}
      <section className="mx-auto max-w-4xl px-5 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-lg font-bold">{view.profile.full_name || view.profile.username}</h2>
            <p className="text-sm text-muted-foreground">{view.profile.headline ?? view.profile.bio ?? ''}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!isOwner && (
              <FollowButton userId={view.portfolio.user_id} username={view.profile.username} />
            )}
            <LikeButton
              targetType="portfolio"
              targetId={view.portfolio.id}
              initialStats={{ count: view.stats.totalStars, liked: false }}
            />
            <a href={view.cvUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-card text-sm">
              <Mail className="h-4 w-4" /> Download CV
            </a>
          </div>
        </div>

        <SkillsCloud skills={view.stats.languages} />

        <Testimonials testimonials={testimonials.testimonials} ownerName={view.profile.full_name ?? undefined} />

        <BlogList posts={blog.posts} portfolioSubdomain={view.portfolio.subdomain} ownerName={view.profile.full_name ?? undefined} />

        <ContactForm
          portfolioId={view.portfolio.id}
          ownerEmail={(view.profile as { social_links?: { email?: string } }).social_links?.email ?? undefined}
          ownerName={view.profile.full_name ?? undefined}
        />
      </section>

      <footer className="border-t border-border bg-background px-5 py-6 text-xs text-muted-foreground">
        OUAGcodes — completely free · <Link href="/directory" className="underline">Directory</Link> ·
        <Link href="/board" className="underline">Board</Link>
      </footer>
    </>
  );
}
