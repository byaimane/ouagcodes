'use client';

import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import type { PortfolioView } from '@/types/portfolio';
import { LanguageBars } from './shared/language-bars';
import { ContributionGraph } from './shared/contribution-graph';
import { ProjectCards } from './shared/project-cards';
import { DownloadCvButton } from './shared/download-cv-button';

// ============================================================================
// TERMINAL HACKER template — monospace CLI aesthetic. (Pro/premium)
// ============================================================================
export function TerminalHackerTemplate({ view }: { view: PortfolioView }) {
  const { profile, portfolio, projects, stats, isPro } = view;
  const accent = portfolio.accent_color || '#22c55e';
  const name = profile.full_name || profile.username;
  const handle = portfolio.provider_username || profile.username;
  const topLangs = stats.languages.slice(0, 8).map((l) => `${l.name}:${l.percentage}%`).join(' ');

  return (
    <div className="min-h-screen bg-black text-emerald-100" style={{ ['--ouag-accent' as string]: accent } as CSSProperties}>
      <div className="mx-auto max-w-5xl px-4 py-8 font-mono sm:px-6">
        {/* window chrome */}
        <div className="overflow-hidden rounded-lg border border-emerald-900/50 bg-[#0a0a0a] shadow-2xl">
          <div className="flex items-center gap-2 border-b border-emerald-900/40 bg-[#111] px-4 py-2">
            <span className="h-3 w-3 rounded-full bg-red-500/80" />
            <span className="h-3 w-3 rounded-full bg-yellow-500/80" />
            <span className="h-3 w-3 rounded-full bg-green-500/80" />
            <span className="ml-2 text-xs text-emerald-600/70">{handle}@ouag.codes — ~/portfolio</span>
          </div>

          <div className="p-5 sm:p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
              <PromptLine cmd={`whoami`} />
              <pre className="mb-3 mt-1 text-sm" style={{ color: accent }}>
{`  name     : ${name}
  role     : ${profile.headline ?? 'developer'}
  location : ${profile.location ?? 'remote'}
  provider : ${portfolio.provider ?? 'git'}
  handle   : @${handle}`}
              </pre>

              <PromptLine cmd={`cat bio.txt`} />
              <p className="mb-4 mt-1 whitespace-pre-wrap text-sm text-emerald-100/80">{profile.bio ?? 'No bio.'}</p>

              <PromptLine cmd={`git stats --summary`} />
              <pre className="mb-4 mt-1 text-xs text-emerald-100/80">
{`  repos=${stats.totalRepos}  stars=${stats.totalStars}  forks=${stats.totalForks}
  followers=${stats.followers}  contributions(12mo)=${stats.totalContributions}
  commits=${stats.totalCommits}  PRs=${stats.totalPullRequests}  issues=${stats.totalIssues}`}
              </pre>

              <PromptLine cmd={`langs --breakdown`} />
              <pre className="mb-4 mt-1 text-xs text-emerald-100/80">  {topLangs || 'n/a'}</pre>
              <div className="mb-4"><LanguageBars languages={stats.languages} max={8} /></div>

              <PromptLine cmd={`contrib --graph --last=365d`} />
              <div className="mb-4 mt-2"><ContributionGraph contributions={stats.contributions} total={stats.totalContributions} /></div>

              {portfolio.skills.length > 0 && (
                <>
                  <PromptLine cmd={`ls skills/`} />
                  <p className="mb-4 mt-1 text-xs" style={{ color: accent }}>{portfolio.skills.join('  ')}</p>
                </>
              )}

              <div className="mt-2 mb-4"><DownloadCvButton cvUrl={view.cvUrl} isPro={isPro} /></div>
            </motion.div>
          </div>
        </div>

        {/* projects */}
        <section className="mt-8">
          <PromptLine cmd={`ls ~/projects --featured`} />
          <div className="mt-3"><ProjectCards projects={projects} accent={accent} variant="terminal" /></div>
        </section>

        <footer className="mt-10 text-center text-xs text-emerald-600/60">
          // powered by ouag.codes · {view.domain}
        </footer>
      </div>
    </div>
  );
}

function PromptLine({ cmd }: { cmd: string }) {
  return (
    <div className="text-sm">
      <span className="text-emerald-600">➜ </span>
      <span className="text-emerald-400">~ </span>
      <span className="text-emerald-100">{cmd}</span>
    </div>
  );
}


