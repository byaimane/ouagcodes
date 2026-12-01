'use client';

import { motion } from 'framer-motion';
import type { LanguageStat } from '@/types/portfolio';

/** Interactive language breakdown bars. */
export function LanguageBars({ languages, max = 8 }: { languages: LanguageStat[]; max?: number }) {
  const items = languages.slice(0, max);
  if (items.length === 0) return <p className="text-sm text-muted-foreground">No language data yet.</p>;
  return (
    <div className="space-y-2.5">
      {items.map((lang, i) => (
        <div key={lang.name}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: lang.color }} />
              {lang.name}
            </span>
            <span className="text-muted-foreground">{lang.percentage}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: lang.color }}
              initial={{ width: 0 }}
              whileInView={{ width: `${Math.max(1, lang.percentage)}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.04, ease: 'easeOut' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
