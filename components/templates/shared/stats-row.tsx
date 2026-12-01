import { Star, GitFork, FolderGit2, Users, Flame } from 'lucide-react';
import type { SyncStats } from '@/types/portfolio';

export function StatsRow({ stats }: { stats: SyncStats }) {
  const items = [
    { icon: Star, label: 'Stars', value: stats.totalStars },
    { icon: GitFork, label: 'Forks', value: stats.totalForks },
    { icon: FolderGit2, label: 'Repos', value: stats.totalRepos },
    { icon: Users, label: 'Followers', value: stats.followers },
    { icon: Flame, label: 'Contributions', value: stats.totalContributions },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {items.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon className="h-3.5 w-3.5" /> {label}
          </div>
          <div className="mt-1 text-xl font-bold">{value.toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
}
