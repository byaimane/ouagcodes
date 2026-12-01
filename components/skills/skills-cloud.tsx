'use client';

import { Code2, Layers, Terminal, Zap, Database } from 'lucide-react';

const LANG_ICONS: Record<string, typeof Code2> = {
  TypeScript: Code2,
  JavaScript: Code2,
  Python: Code2,
  Rust: Zap,
  Go: Terminal,
  Java: Layers,
  Ruby: Zap,
  PHP: Code2,
  C: Code2,
  Cpp: Code2,
  Csharp: Code2,
};

interface SkillChipProps {
  name: string;
  percentage: number;
  color: string;
}

export function SkillChip({ name, percentage, color }: SkillChipProps) {
  const Icon = LANG_ICONS[name] ?? Code2;
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm">
      <div className="flex h-4 w-4 items-center justify-center rounded-full bg-muted">
        <Icon className="h-2 w-2 text-muted-foreground" />
      </div>
      <span className="font-medium">{name}</span>
      <span className="ml-auto text-xs font-mono text-muted-foreground">{percentage}%</span>
    </span>
  );
}

interface SkillsCloudProps {
  skills: Array<{ name: string; color: string; bytes: number; percentage: number }>;
  title?: string;
}

export function SkillsCloud({ skills, title = 'Top languages' }: SkillsCloudProps) {
  if (!skills?.length) return null;
  return (
    <section className="mb-6">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="flex flex-wrap gap-2">
        {skills.slice(0, 8).map((s) => (
          <SkillChip key={s.name} name={s.name} percentage={s.percentage} color={s.color} />
        ))}
      </div>
    </section>
  );
}
