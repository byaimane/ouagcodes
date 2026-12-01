'use client';

import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import type { PortfolioView } from '@/types/portfolio';
import { LanguageBars } from './shared/language-bars';
import { ContributionGraph } from './shared/contribution-graph';
import { ProjectCards } from './shared/project-cards';
import { StatsRow } from './shared/stats-row';
import { SocialLinksRow } from './shared/social-links';
import { DownloadCvButton } from './shared/download-cv-button';

// ============================================================================
// BENTO GRID template — modern asymmetric grid.
// ============================================================================
export function BentoGridTemplate({ view }: { view: PortfolioView }) {
  const { profile, portfolio, projects, stats, isPro } = view;
  const accent = portfolio.accent_color || '#6366f1';
  const name = profile.full_name || profile.username;
  const featured = projects.filter((p) => p.is_featured);
  const shownProjects = (featured.length ? featured : projects);

  return (
    <div className="min-h-screen bg-background text-foreground" style={{ ['--ouag-accent' as string]: accent } as CSSProperties}>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 gap-4 md:grid-cols-3 md:grid-rows-[auto]"
        >
          {/* Hero cell */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 md:col-span-2">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: accent }} />
            <div className="flex items-start gap-4">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt={name} className="h-16 w-16 rounded-2xl object-cover ring-1 ring-border" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-bold text-white" style={{ backgroundColor: accent }}>
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{name}</h1>
                {profile.headline && <p className="mt-0.5 text-sm" style={{ color: accent }}>{profile.headline}</p>}
                {profile.location && <p className="mt-1 text-xs text-muted-foreground">📍 {profile.location}</p>}
              </div>
            </div>
            {profile.bio && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <SocialLinksRow links={portfolio.social_links ?? {}} />
              <DownloadCvButton cvUrl={view.cvUrl} isPro={isPro} />
            </div>
          </div>

          {/* Skills cell */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Skills</h2>
            <div className="flex flex-wrap gap-1.5">
              {(portfolio.skills.length ? portfolio.skills : stats.languages.map((l) => l.name)).slice(0, 14).map((s) => (
                <span key={s} className="rounded-md border border-border bg-muted px-2 py-0.5 text-xs">{s}</span>
              ))}
            </div>
          </div>

          {/* Stats cell */}
          <div className="rounded-2xl border border-border bg-card p-6 md:col-span-3">
            <StatsRow stats={stats} />
          </div>

          {/* Languages cell */}
          <div className="rounded-2xl border border-border bg-card p-6 md:col-span-1">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Languages</h2>
            <LanguageBars languages={stats.languages} max={6} />
          </div>

          {/* Contributions cell */}
          <div className="rounded-2xl border border-border bg-card p-6 md:col-span-2">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Contributions</h2>
            <ContributionGraph contributions={stats.contributions} total={stats.totalContributions} />
          </div>
        </motion.div>

        {/* Featured projects */}
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-bold">Featured projects</h2>
          <ProjectCards projects={shownProjects} accent={accent} />
        </section>

        {/* Experience */}
        {portfolio.work_experience?.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 text-lg font-bold">Experience</h2>
            <div className="space-y-3">
              {portfolio.work_experience.map((e) => (
                <div key={e.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold">{e.role}{e.company ? ` · ${e.company}` : ''}</h3>
                    <span className="text-xs text-muted-foreground">
                      {[e.start_date, e.current ? 'Present' : e.end_date].filter(Boolean).join(' – ')}
                    </span>
                  </div>
                  {e.location && <p className="text-xs text-muted-foreground">{e.location}</p>}
                  {e.description && <p className="mt-1 text-sm text-muted-foreground">{e.description}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="mt-12 border-t border-border py-6 text-center text-xs text-muted-foreground">
          Powered by <a href="https://ouag.codes" className="underline">OUAGcodes</a> · {view.domain}
        </footer>
      </div>
    </div>
  );
}


