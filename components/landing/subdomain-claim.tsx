'use client';

import { useEffect, useState } from 'react';
import { Github, Gitlab, Sparkles, Check, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { slugify, isValidSubdomain } from '@/lib/domains';
import { signInWithGitHub, signInWithGitLab } from '@/lib/auth';

type Availability = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

export function SubdomainClaim({ initial = '' }: { initial?: string }) {
  const [name, setName] = useState(slugify(initial));
  const [status, setStatus] = useState<Availability>('idle');

  useEffect(() => {
    const slug = slugify(name);
    if (!slug) {
      setStatus('idle');
      return;
    }
    if (!isValidSubdomain(slug)) {
      setStatus('invalid');
      return;
    }
    setStatus('checking');
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/subdomain/check?name=${encodeURIComponent(slug)}`, { signal: ctrl.signal });
        const json = await res.json();
        setStatus(json.available ? 'available' : json.valid === false ? 'invalid' : 'taken');
      } catch {
        /* aborted */
      }
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [name]);

  const slug = slugify(name) || 'yourname';

  return (
    <div className="w-full max-w-xl">
      <div className="flex items-stretch gap-2 rounded-xl border border-border bg-card p-2 shadow-sm">
        <div className="flex flex-1 items-center gap-1 rounded-lg bg-muted px-3">
          <span className="whitespace-nowrap font-mono text-sm text-muted-foreground">ouag.codes/</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.toLowerCase())}
            placeholder="yourname"
            aria-label="Choose your portfolio path"
            className="w-full bg-transparent py-2.5 font-mono text-sm outline-none"
          />
        </div>
        <StatusBadge status={status} />
      </div>

      <p className="mt-2 min-h-[1.25rem] font-mono text-xs text-muted-foreground">
        → ouag.codes/{slug}
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button
          size="lg"
          className="flex-1"
          disabled={status === 'taken' || status === 'invalid'}
          onClick={() => signInWithGitHub({ claimSubdomain: slug, next: '/dashboard' })}
        >
          <Github className="h-5 w-5" />
          Claim & Import with GitHub
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="flex-1"
          disabled={status === 'taken' || status === 'invalid'}
          onClick={() => signInWithGitLab({ claimSubdomain: slug, next: '/dashboard' })}
        >
          <Gitlab className="h-5 w-5" />
          Claim & Import with GitLab
        </Button>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Availability }) {
  if (status === 'checking') return <span className="flex items-center px-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /></span>;
  if (status === 'available') return <span className="flex items-center gap-1 px-2 text-xs text-green-600"><Check className="h-4 w-4" /> available</span>;
  if (status === 'taken') return <span className="flex items-center gap-1 px-2 text-xs text-red-500"><X className="h-4 w-4" /> taken</span>;
  if (status === 'invalid') return <span className="flex items-center gap-1 px-2 text-xs text-red-500"><X className="h-4 w-4" /> invalid</span>;
  return <span className="flex items-center px-2 text-muted-foreground"><Sparkles className="h-4 w-4" /></span>;
}
