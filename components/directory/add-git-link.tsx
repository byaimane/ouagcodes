'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { signInWithGitHub } from '@/lib/auth';

/**
 * Add a repo to the directory by git link — imports EVERYTHING about the repo
 * onto your own portfolio (then it shows here). Separate from GitHub sync.
 */
export function AddGitLinkCard({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/projects/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repo_url: url.trim(), create: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(json.error ?? 'Import failed.'); return; }
      setUrl('');
      setMsg(`Added “${json.project?.name ?? 'repo'}” — imported name, description, stars, forks, language, topics, homepage & more.`);
      router.refresh();
    } finally { setBusy(false); }
  }

  return (
    <Card className="mb-8 border-primary/30">
      <CardContent className="pt-5">
        <div className="mb-2 flex items-center gap-2 font-semibold">
          <Link2 className="h-4 w-4 text-primary" /> Add a repo by git link
        </div>
        <p className="mb-3 text-sm text-muted-foreground">
          Paste any public GitHub or GitLab repo URL — we import all info and add it to your portfolio in this directory.
        </p>
        {!signedIn ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">Sign in to add repos.</p>
            <Button onClick={() => signInWithGitHub({ next: '/directory' })}>Continue with GitHub</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/owner/repo or https://gitlab.com/owner/repo"
              className="flex-1"
            />
            <Button type="submit" disabled={busy || !url.trim()}>{busy ? 'Importing…' : 'Import & add'}</Button>
          </form>
        )}
        {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
        {msg && <p className="mt-2 text-sm text-green-600">{msg}</p>}
        {signedIn && (
          <p className="mt-2 text-xs text-muted-foreground">
            Adds to <strong>your</strong> portfolio. Nothing appears here if your portfolio isn&apos;t published — publish
            from your <a href="/dashboard" className="underline">Studio</a>. Manage entries at{' '}
            <a href="/dashboard/projects" className="underline">Dashboard → Projects</a>.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
