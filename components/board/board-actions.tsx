'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquarePlus, Github, Gitlab, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { signInWithGitHub, signInWithGitLab } from '@/lib/auth';

/** Sign-in prompt shown to visitors who want to post. */
export function BoardAuthPrompt({ next, message }: { next: string; message?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{message ?? 'Join the discussion'}</CardTitle>
        <CardDescription>Sign in with GitHub or GitLab to post threads and replies — free.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button onClick={() => signInWithGitHub({ next })}>
          <Github className="h-4 w-4" /> Continue with GitHub
        </Button>
        <Button variant="outline" onClick={() => signInWithGitLab({ next })}>
          <Gitlab className="h-4 w-4" /> Continue with GitLab
        </Button>
      </CardContent>
    </Card>
  );
}

/** Collapsible "new thread" composer for /board. */
export function NewThreadForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/board', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title,
          body,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 5),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error?.title?.[0] ?? json.error?.body?.[0] ?? json.error ?? 'Could not post.');
        return;
      }
      setTitle('');
      setBody('');
      setTags('');
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <MessageSquarePlus className="h-4 w-4" /> New thread
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Start a thread</CardTitle>
        <CardDescription>Ask a question, share a build, or help another developer.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Thread title (e.g. How do I verify my custom domain?)"
            maxLength={160}
            required
          />
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your post… (Markdown-ish plain text)"
            rows={5}
            maxLength={12000}
            required
          />
          <Input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags, comma separated (domain, sync, theme)"
            maxLength={160}
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || title.trim().length < 3 || body.trim().length === 0}>
              {busy ? 'Posting…' : 'Post thread'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/** Reply composer for a single thread. */
export function ReplyForm({ threadId }: { threadId: string }) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/board/${threadId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error?.body?.[0] ?? json.error ?? 'Could not reply.');
        return;
      }
      setBody('');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write a reply…"
        rows={3}
        maxLength={8000}
      />
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={busy || body.trim().length === 0}>
          {busy ? 'Posting…' : 'Post reply'}
        </Button>
      </div>
    </form>
  );
}

/** Delete own thread or reply. */
export function DeleteButton({
  threadId,
  replyId,
  className,
}: {
  threadId: string;
  replyId?: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!confirm(replyId ? 'Delete this reply?' : 'Delete this thread and all replies?')) return;
    setBusy(true);
    try {
      const url = replyId ? `/api/board/${threadId}?reply=${replyId}` : `/api/board/${threadId}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (res.ok) {
        if (!replyId) router.push('/board');
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="ghost" size="icon" onClick={remove} disabled={busy} className={className} aria-label="Delete">
      <Trash2 className="h-4 w-4 text-muted-foreground" />
    </Button>
  );
}
