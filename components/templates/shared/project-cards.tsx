'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, GitFork, ExternalLink, Search } from 'lucide-react';
import type { SyncedProject } from '@/types/portfolio';
import { Badge } from '@/components/ui/badge';

/** Filterable project cards: search + language filter + featured toggle. */
export function ProjectCards({
  projects,
  accent,
  variant = 'grid',
}: {
  projects: SyncedProject[];
  accent: string;
  variant?: 'grid' | 'terminal';
}) {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState<string>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const languages = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => p.primary_language && set.add(p.primary_language));
    return [...set].sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (featuredOnly && !p.is_featured) return false;
      if (language !== 'all' && p.primary_language !== language) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        p.topics.some((t) => t.toLowerCase().includes(q)) ||
        (p.primary_language ?? '').toLowerCase().includes(q)
      );
    });
  }, [projects, query, language, featuredOnly]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects…"
            className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm"
          />
        </div>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        >
          <option value="all">All languages</option>
          {languages.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input type="checkbox" checked={featuredOnly} onChange={(e) => setFeaturedOnly(e.target.checked)} />
          Featured
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No projects match your filters.</p>
      ) : (
        <div className={variant === 'terminal' ? 'space-y-2' : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
          {filtered.map((p, i) =>
            variant === 'terminal' ? (
              <TerminalCard key={p.id} p={p} accent={accent} index={i} />
            ) : (
              <GridCard key={p.id} p={p} accent={accent} index={i} />
            ),
          )}
        </div>
      )}
    </div>
  );
}

function GridCard({ p, accent, index }: { p: SyncedProject; accent: string; index: number }) {
  return (
    <motion.a
      href={p.live_demo_url || p.repo_url}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.03, 0.3) }}
      whileHover={{ y: -3 }}
      className="group flex flex-col rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-lg"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="font-semibold leading-tight" style={{ color: accent }}>
          {p.name}
        </h3>
        {p.is_featured && <Badge variant="pro">Featured</Badge>}
      </div>
      <p className="line-clamp-3 flex-1 text-sm text-muted-foreground">{p.description || 'No description.'}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.topics.slice(0, 4).map((t) => (
          <span key={t} className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <Star className="h-3.5 w-3.5" /> {p.stars}
          </span>
          <span className="flex items-center gap-1">
            <GitFork className="h-3.5 w-3.5" /> {p.forks}
          </span>
          {p.primary_language && <span>{p.primary_language}</span>}
        </span>
        <ExternalLink className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
      </div>
    </motion.a>
  );
}

function TerminalCard({ p, accent }: { p: SyncedProject; accent: string; index: number }) {
  return (
    <a
      href={p.live_demo_url || p.repo_url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded border border-emerald-900/40 bg-black/40 p-3 font-mono text-sm hover:border-emerald-500/60"
    >
      <div className="flex items-center justify-between">
        <span style={{ color: accent }}>$ {p.name}</span>
        <span className="text-xs text-emerald-500/70">
          ★{p.stars} ⑂{p.forks}
        </span>
      </div>
      {p.description && <p className="mt-1 text-xs text-emerald-100/70">// {p.description}</p>}
      <div className="mt-1 text-xs text-emerald-600/70">
        [{p.primary_language ?? 'unknown'}] {p.topics.slice(0, 4).join(' ')}
      </div>
    </a>
  );
}
