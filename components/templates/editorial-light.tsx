'use client';

import { motion } from 'framer-motion';
import type { PortfolioView } from '@/types/portfolio';
import { LanguageBars } from './shared/language-bars';
import { ProjectCards } from './shared/project-cards';
import { SocialLinksRow } from './shared/social-links';
import { DownloadCvButton } from './shared/download-cv-button';
import { StatsRow } from './shared/stats-row';

// ============================================================================
// EDITORIAL LIGHT template — typographic light layout. (Pro/premium)
// ============================================================================
export function EditorialLightTemplate({ view }: { view: PortfolioView }) {
  const { profile, portfolio, projects, stats, isPro } = view;
  const accent = portfolio.accent_color || '#111827';
  const name = profile.full_name || profile.username;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <div className="mx-auto max-w-4xl px-5 py-14">
        <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="border-b border-stone-200 pb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-stone-400">Portfolio</p>
          <h1 className="mt-2 font-serif text-5xl tracking-tight">{name}</h1>
          {profile.headline && <p className="mt-2 text-lg text-stone-500">{profile.headline}</p>}
          {profile.location && <p className="mt-1 text-sm text-stone-400">{profile.location}</p>}
          {profile.bio && <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-stone-600">{profile.bio}</p>}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <SocialLinksRow links={portfolio.social_links ?? {}} />
            <DownloadCvButton cvUrl={view.cvUrl} isPro={isPro} />
          </div>
        </motion.header>

        <section className="mt-10"><StatsRow stats={stats} /></section>

        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <section>
            <h2 className="mb-4 font-serif text-2xl">Languages</h2>
            <LanguageBars languages={stats.languages} />
          </section>
          <section>
            <h2 className="mb-4 font-serif text-2xl">Skills</h2>
            <div className="flex flex-wrap gap-2">
              {(portfolio.skills.length ? portfolio.skills : stats.languages.map((l) => l.name)).map((s) => (
                <span key={s} className="rounded border border-stone-300 px-2 py-0.5 text-xs text-stone-600">{s}</span>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-12">
          <h2 className="mb-4 font-serif text-2xl">Projects</h2>
          <ProjectCards projects={projects} accent={accent} />
        </section>

        {portfolio.work_experience?.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 font-serif text-2xl">Experience</h2>
            <ol className="space-y-4 border-l border-stone-200 pl-5">
              {portfolio.work_experience.map((e) => (
                <li key={e.id}>
                  <h3 className="font-semibold">{e.role}{e.company ? `, ${e.company}` : ''}</h3>
                  <p className="text-xs text-stone-400">{[e.start_date, e.current ? 'Present' : e.end_date].filter(Boolean).join(' – ')}</p>
                  {e.description && <p className="mt-1 text-sm text-stone-600">{e.description}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <footer className="mt-14 border-t border-stone-200 pt-6 text-center text-xs text-stone-400">
          Powered by <a href="https://ouag.codes" className="underline">OUAGcodes</a> · {view.domain}
        </footer>
      </div>
    </div>
  );
}
