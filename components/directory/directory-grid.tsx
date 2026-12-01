'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, GitFork, FolderGit2, Search, ExternalLink, ArrowRight } from 'lucide-react';
import type { DirectoryEntry } from '@/lib/directory';

/**
 * Public directory of portfolios: search by name / handle / headline / language,
 * filter by language, and jump straight to each developer's projects & repos.
 */
export function DirectoryGrid({ entries }: { entries: DirectoryEntry[] }) {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');

  const languages = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => e.languages.forEach((l) => set.add(l)));
    return [...set].sort();
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (language !== 'all' && !e.languages.includes(language)) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.subdomain.toLowerCase().includes(q) ||
        (e.headline ?? '').toLowerCase().includes(q) ||
        (e.bio ?? '').toLowerCase().includes(q) ||
        e.languages.some((l) => l.toLowerCase().includes(q)) ||
        e.skills.some((s) => s.toLowerCase().includes(q)) ||
        e.projects.some((p) => p.name.toLowerCase().includes(q))
      );
    });
  }, [entries, query, language]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search developers, skills, repos…"
            aria-label="Search the directory"
            className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Filter by language"
          className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="all">All languages</option>
          {languages.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground">
          {filtered.length} of {entries.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">
          {entries.length === 0
            ? 'No published portfolios yet — be the first to claim yours.'
            : 'Nothing matches your search.'}
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((e, i) => (
            <motion.a
              key={e.id}
              href={e.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.4) }}
              className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-lg"
            >
              <div className="flex items-start gap-3">
                {e.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.avatarUrl} alt={e.name} className="h-12 w-12 rounded-full object-cover ring-1 ring-border" />
                ) : (
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-white"
                    style={{ backgroundColor: e.accent }}
                  >
                    {e.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-semibold">{e.name}</h3>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">ouag.codes/{e.subdomain}</p>
                  {e.headline && <p className="mt-0.5 truncate text-sm text-muted-foreground">{e.headline}</p>}
                </div>
              </div>

              {e.bio && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{e.bio}</p>}

              {/* stats */}
              <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" /> {e.stars}</span>
                <span className="flex items-center gap-1"><GitFork className="h-3.5 w-3.5" /> {e.forks}</span>
                <span className="flex items-center gap-1"><FolderGit2 className="h-3.5 w-3.5" /> {e.repoCount}</span>
              </div>

              {/* languages */}
              {e.languages.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {e.languages.slice(0, 4).map((l) => (
                    <span key={l} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{l}</span>
                  ))}
                </div>
              )}

              {/* top projects / repos */}
              {e.projects.length > 0 && (
                <div className="mt-4 border-t border-border pt-3">
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Top repos</p>
                  <ul className="space-y-1.5">
                    {e.projects.slice(0, 3).map((p) => (
                      <li key={p.repo_url} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-mono">{p.name}</span>
                        <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
                          {p.primary_language && <span className="hidden sm:inline">{p.primary_language}</span>}
                          ★ {p.stars}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{e.skills.slice(0, 3).join(' · ')}</span>
                <span className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                  View portfolio <ExternalLink className="h-3 w-3" />
                </span>
              </div>
            </motion.a>
          ))}
        </div>
      )}
    </div>
  );
}
