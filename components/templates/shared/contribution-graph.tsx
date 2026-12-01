'use client';

import { useMemo } from 'react';
import type { ContributionDay } from '@/types/portfolio';

const LEVEL_COLORS = ['rgba(148,163,184,0.18)', '#9be9a8', '#40c463', '#30a14e', '#216e39'];

function levelFor(count: number, provided?: string): string {
  if (provided && provided.startsWith('#')) return provided;
  if (count <= 0) return LEVEL_COLORS[0];
  if (count < 3) return LEVEL_COLORS[1];
  if (count < 6) return LEVEL_COLORS[2];
  if (count < 10) return LEVEL_COLORS[3];
  return LEVEL_COLORS[4];
}

/** GitHub-style contribution heatmap. Builds a Sun→Sat 7-row grid. */
export function ContributionGraph({ contributions, total }: { contributions: ContributionDay[]; total?: number }) {
  const weeks = useMemo(() => buildWeeks(contributions), [contributions]);
  const totalCount = total ?? contributions.reduce((s, c) => s + c.count, 0);

  if (contributions.length === 0) {
    return <p className="text-sm text-muted-foreground">No contribution data available.</p>;
  }

  return (
    <div>
      <div className="mb-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{totalCount.toLocaleString()}</span> contributions in the last year
      </div>
      <div className="overflow-x-auto">
        <div className="inline-flex gap-[3px]">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((day, di) =>
                day ? (
                  <span
                    key={day.date}
                    title={`${day.count} contribution${day.count === 1 ? '' : 's'} on ${day.date}`}
                    className="h-[11px] w-[11px] rounded-[2px]"
                    style={{ backgroundColor: levelFor(day.count, day.color) }}
                  />
                ) : (
                  <span key={`empty-${wi}-${di}`} className="h-[11px] w-[11px]" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function buildWeeks(contributions: ContributionDay[]): Array<Array<ContributionDay | null>> {
  const sorted = [...contributions].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return [];
  const byDate = new Map(sorted.map((d) => [d.date, d]));

  // start on the Sunday on/before first date
  const first = new Date(sorted[0].date + 'T00:00:00Z');
  const start = new Date(first);
  start.setUTCDate(start.getUTCDate() - first.getUTCDay());
  const last = new Date(sorted[sorted.length - 1].date + 'T00:00:00Z');

  const weeks: Array<Array<ContributionDay | null>> = [];
  const cursor = new Date(start);
  while (cursor <= last) {
    const week: Array<ContributionDay | null> = [];
    for (let d = 0; d < 7; d++) {
      const iso = cursor.toISOString().slice(0, 10);
      const day = byDate.get(iso);
      week.push(day ?? null);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}
