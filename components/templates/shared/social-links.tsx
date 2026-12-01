import { Github, Gitlab, Twitter, Linkedin, Globe, Mail, Youtube, MessageCircle } from 'lucide-react';
import type { SocialLinks } from '@/types/portfolio';

const MAP: Array<{ keys: string[]; icon: typeof Github; label: string; prefix?: string }> = [
  { keys: ['github'], icon: Github, label: 'GitHub' },
  { keys: ['gitlab'], icon: Gitlab, label: 'GitLab' },
  { keys: ['twitter', 'x'], icon: Twitter, label: 'Twitter / X' },
  { keys: ['linkedin'], icon: Linkedin, label: 'LinkedIn' },
  { keys: ['website', 'url'], icon: Globe, label: 'Website' },
  { keys: ['email'], icon: Mail, label: 'Email', prefix: 'mailto:' },
  { keys: ['youtube'], icon: Youtube, label: 'YouTube' },
  { keys: ['discord'], icon: MessageCircle, label: 'Discord' },
];

export function SocialLinksRow({ links }: { links: SocialLinks }) {
  const rendered = MAP.flatMap(({ keys, icon: Icon, label, prefix }) => {
    const value = keys.map((k) => links[k]).find((v) => typeof v === 'string' && v.length > 0);
    if (!value) return [];
    const href = prefix ? `${prefix}${value}` : value.startsWith('http') ? value : `https://${value}`;
    return [{ Icon, label, href }];
  });
  if (rendered.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {rendered.map(({ Icon, label, href }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="text-muted-foreground transition hover:text-foreground">
          <Icon className="h-5 w-5" />
        </a>
      ))}
    </div>
  );
}
