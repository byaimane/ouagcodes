import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerUser } from '@/lib/supabase/server';
import { Customizer } from '@/components/customizer/customizer';
import { SignOutButton } from '@/components/sign-out-button';
import { canonicalDomainFor } from '@/lib/portfolio';
import { isAdminEmail, adminUserIds } from '@/lib/admin';
import type { Portfolio, PortfolioView, Profile, SyncedProject, SyncStats } from '@/types/portfolio';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const { supabase, user } = await getServerUser();
  if (!user) redirect('/');

  const [{ data: profile }, { data: portfolio }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle(),
  ]);

  if (!profile || !portfolio) redirect('/');

  const p = portfolio as Portfolio;
  const { data: projects } = await supabase
    .from('synced_projects')
    .select('*')
    .eq('portfolio_id', p.id)
    .order('is_featured', { ascending: false })
    .order('display_order', { ascending: true });

  const domain = canonicalDomainFor(p);
  const stats = (p.sync_stats && typeof p.sync_stats === 'object' ? p.sync_stats : {}) as SyncStats;
  const isPro = (profile as Profile).plan_tier === 'pro';
  const projectList = (projects ?? []) as SyncedProject[];

  const view: PortfolioView = {
    profile: profile as Profile,
    portfolio: p,
    projects: projectList,
    stats: {
      totalStars: stats.totalStars ?? 0,
      totalForks: stats.totalForks ?? 0,
      totalRepos: stats.totalRepos ?? projectList.length,
      followers: stats.followers ?? 0,
      following: stats.following ?? 0,
      totalContributions: stats.totalContributions ?? 0,
      totalCommits: stats.totalCommits ?? 0,
      totalPullRequests: stats.totalPullRequests ?? 0,
      totalIssues: stats.totalIssues ?? 0,
      languages: stats.languages ?? [],
      contributions: stats.contributions ?? [],
      generatedAt: stats.generatedAt ?? new Date().toISOString(),
    },
    domain,
    canonicalUrl: `https://${domain}`,
    cvUrl: `/api/resume/${encodeURIComponent(p.subdomain)}/pdf`,
    isPro,
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-2">
        <div className="flex items-center gap-4">
          <Link href="/" className="font-bold tracking-tight">OUAGcodes</Link>
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
            ouag.codes/{p.subdomain}
          </span>
          {isPro ? <span className="rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-2 py-0.5 text-[10px] font-semibold text-white">PRO</span> : null}
        </div>
        <nav className="flex flex-wrap items-center gap-3 text-sm">
          <a href={`https://${domain}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">View site ↗</a>
          <Link href="/dashboard/projects" className="text-muted-foreground hover:text-foreground">Projects</Link>
          <a href="/board" className="text-muted-foreground hover:text-foreground">Board</a>
          <a href="/directory" className="text-muted-foreground hover:text-foreground">Directory</a>
          <a href="/pricing" className="text-muted-foreground hover:text-foreground">Pricing</a>
          {(isAdminEmail(user.email) ||
            (profile as { is_admin?: boolean } | null)?.is_admin ||
            adminUserIds().includes(user.id)) && (
            <Link href="/admin" className="text-muted-foreground hover:text-foreground">Admin</Link>
          )}
          <Link href="/dashboard/billing" className="text-muted-foreground hover:text-foreground">Billing</Link>
          <SignOutButton />
        </nav>
      </header>
      <Customizer initial={view} />
    </div>
  );
}

