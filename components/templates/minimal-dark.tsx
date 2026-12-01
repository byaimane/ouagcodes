'use client';

import { motion } from 'framer-motion';
import type { PortfolioView } from '@/types/portfolio';
import { LanguageBars } from './shared/language-bars';
import { ContributionGraph } from './shared/contribution-graph';
import { ProjectCards } from './shared/project-cards';
import { StatsRow } from './shared/stats-row';
import { SocialLinksRow } from './shared/social-links';
import { DownloadCvButton } from './shared/download-cv-button';

// ============================================================================
// MINIMAL DARK template — clean dark canvas, content-first.
// ============================================================================
export function MinimalDarkTemplate({ view }: { view: PortfolioView }) {
  const { profile, portfolio, projects, stats, isPro } = view;
  const accent = portfolio.accent_color || '#e5e7eb';
  const name = profile.full_name || profile.username;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-3xl px-5 py-14">
        <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="flex items-center gap-4">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt={name} className="h-14 w-14 rounded-full object-cover" />
            ) : null}
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">{name}</h1>
              {profile.headline && <p className="text-sm text-neutral-400">{profile.headline}</p>}
            </div>
          </div>
          {profile.bio && <p className="mt-5 leading-relaxed text-neutral-300">{profile.bio}</p>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <SocialLinksRow links={portfolio.social_links ?? {}} />
            <DownloadCvButton cvUrl={view.cvUrl} isPro={isPro} />
          </div>
        </motion.header>

        <section className="mt-10"><StatsRow stats={stats} /></section>

        <section className="mt-10">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-neutral-500">Languages</h2>
          <LanguageBars languages={stats.languages} />
        </section>

        <section className="mt-10">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-neutral-500">Contributions</h2>
          <ContributionGraph contributions={stats.contributions} total={stats.totalContributions} />
        </section>

        {portfolio.skills.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-neutral-500">Skills</h2>
            <div className="flex flex-wrap gap-2">
              {portfolio.skills.map((s) => (
                <span key={s} className="rounded-full border border-neutral-800 px-3 py-1 text-xs text-neutral-300" style={{ borderColor: `${accent}33` }}>{s}</span>
              ))}
            </div>
          </section>
        )}

        <section className="mt-10">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-neutral-500">Projects</h2>
          <ProjectCards projects={projects} accent={accent} />
        </section>

        <footer className="mt-14 border-t border-neutral-900 pt-6 text-center text-xs text-neutral-600">
          Powered by <a href="https://ouag.codes" className="underline">OUAGcodes</a> · {view.domain}
        </footer>
      </div>
    </div>
  );
}
