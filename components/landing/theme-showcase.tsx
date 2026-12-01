'use client';

import { THEMES } from '@/lib/themes';
import { Badge } from '@/components/ui/badge';

export function ThemeShowcase() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {THEMES.map((t) => (
        <div key={t.id} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="relative h-32" style={{ background: t.previewBg }}>
            <div className="absolute inset-4 rounded-lg border" style={{ borderColor: `${t.previewAccent}55` }}>
              <div className="h-3 w-1/2 rounded" style={{ background: t.previewAccent, margin: 8, opacity: 0.9 }} />
              <div className="h-2 w-2/3 rounded" style={{ background: t.previewAccent, margin: 8, opacity: 0.4 }} />
              <div className="mt-2 grid grid-cols-3 gap-1 px-2">
                <div className="h-8 rounded" style={{ background: `${t.previewAccent}22` }} />
                <div className="h-8 rounded" style={{ background: `${t.previewAccent}22` }} />
                <div className="h-8 rounded" style={{ background: `${t.previewAccent}22` }} />
              </div>
            </div>
          </div>
          <div className="p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{t.name}</span>
              {t.premium ? <Badge variant="pro">Pro</Badge> : <Badge variant="secondary">Free</Badge>}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
