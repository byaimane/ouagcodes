import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerUser } from '@/lib/supabase/server';
import { ProjectManager } from '@/components/projects/project-manager';
import type { Portfolio, SyncedProject } from '@/types/portfolio';

export const dynamic = 'force-dynamic';

export default async function ProjectsDirectoryPage() {
  const { supabase, user } = await getServerUser();
  if (!user) redirect('/');

  const { data: portfolio } = await supabase
    .from('portfolios')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!portfolio) redirect('/');
  const p = portfolio as Portfolio;

  const { data: projects } = await supabase
    .from('synced_projects')
    .select('*')
    .eq('portfolio_id', p.id)
    .order('is_featured', { ascending: false })
    .order('display_order', { ascending: true });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between border-b border-border px-5">
        <div className="flex items-center gap-4">
          <Link href="/" className="font-bold tracking-tight">OUAGcodes</Link>
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
            ouag.codes/{p.subdomain}
          </span>
        </div>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/dashboard" className="text-muted-foreground hover:text-foreground">Studio</Link>
          <span className="font-medium">Projects</span>
          <a href="/board" className="text-muted-foreground hover:text-foreground">Board</a>
          <a href="/directory" className="text-muted-foreground hover:text-foreground">Directory</a>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-8">
        <h1 className="text-2xl font-bold">Projects directory</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Add repositories and projects by hand — they appear on your published portfolio and in the public
          OUAGcodes directory. Synced GitHub/GitLab repos stay managed from the Studio.
        </p>
        <div className="mt-6">
          {!p.is_published && (
            <div className="mb-4 rounded-lg border border-yellow-500/50 bg-yellow-500/5 p-3 text-sm">
              ⚠️ Your portfolio isn&apos;t published — projects won&apos;t appear in the public directory.{' '}
              <Link href="/dashboard" className="font-medium underline">Publish in Studio →</Link>
            </div>
          )}
          <ProjectManager initial={(projects ?? []) as SyncedProject[]} />
        </div>
      </main>
    </div>
  );
}
