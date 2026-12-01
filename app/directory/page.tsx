import type { Metadata } from 'next';
import Link from 'next/link';
import { getDirectoryEntries } from '@/lib/directory';
import { getServerUser } from '@/lib/supabase/server';
import { DirectoryGrid } from '@/components/directory/directory-grid';
import { AddGitLinkCard } from '@/components/directory/add-git-link';
import { Sparkles } from 'lucide-react';

// Public directory — rendered dynamically so newly added repos/projects show immediately.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Developer Directory',
  description:
    'Browse every published OUAGcodes portfolio — developers, their projects, repositories, languages and contribution stats, all in one place.',
  alternates: { canonical: '/directory' },
};

export default async function DirectoryPage() {
  const [entries, { user }] = await Promise.all([getDirectoryEntries(), getServerUser()]);

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            OUAGcodes
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <span className="font-medium">Directory</span>
            <a href="/#templates" className="text-muted-foreground hover:text-foreground">Templates</a>
            <a href="/dashboard" className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">
              Add yours
            </a>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Developer directory</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every published portfolio in one place — explore developers, their repositories, top languages, and featured
          projects. Claim your own spot and your work gets listed here automatically.
        </p>

        <AddGitLinkCard signedIn={Boolean(user)} />

        <div className="mt-2">
          <DirectoryGrid entries={entries} />
        </div>

        <footer className="mt-14 border-t border-border py-8 text-center text-xs text-muted-foreground">
          OUAGcodes · <a href="/" className="underline">ouag.codes</a> · completely free
        </footer>
      </div>
    </main>
  );
}
