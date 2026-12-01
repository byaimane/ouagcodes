import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageSquare, MessagesSquare, Sparkles } from 'lucide-react';
import { getServerUser } from '@/lib/supabase/server';
import { timeAgo } from '@/lib/format';
import { NewThreadForm, BoardAuthPrompt } from '@/components/board/board-actions';
import { Button } from '@/components/ui/button';

type AuthorInfo = { id: string; username: string; full_name: string | null; avatar_url: string | null };

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Discussion Board',
  description:
    'The OUAGcodes discussion board — ask about portfolios, domains, sync and themes, or help other developers ship their work.',
  alternates: { canonical: '/board' },
};

interface ThreadRow {
  id: string;
  author_id: string;
  title: string;
  body: string;
  tags: string[];
  reply_count: number;
  last_activity_at: string;
  created_at: string;
}

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, user } = await getServerUser();
  const q = ((await searchParams).q ?? '').trim();

  let query = supabase
    .from('board_threads')
    .select('id,author_id,title,body,tags,reply_count,last_activity_at,created_at')
    .order('last_activity_at', { ascending: false })
    .limit(50);
  if (q) {
    const safe = q.replace(/[%,_()]/g, ' ').slice(0, 80);
    if (safe.trim()) query = query.or(`title.ilike.%${safe}%,body.ilike.%${safe}%`);
  }
  const { data } = await query;
  const threads = (data ?? []) as ThreadRow[];

  // authors (profiles live in `public`, no PostgREST embed through auth.users)
  const authorIds = [...new Set(threads.map((t) => t.author_id))];
  const { data: profileRows } = authorIds.length
    ? await supabase.from('profiles').select('id,username,full_name,avatar_url').in('id', authorIds)
    : { data: [] as AuthorInfo[] };
  const byId = new Map<string, AuthorInfo>(
    ((profileRows ?? []) as AuthorInfo[]).map((p) => [p.id, p]),
  );

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            OUAGcodes
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <a href="/directory" className="text-muted-foreground hover:text-foreground">Directory</a>
            <span className="font-medium">Board</span>
            <a href="/dashboard" className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">
              Your portfolio
            </a>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
              <MessagesSquare className="h-7 w-7" /> Discussion board
            </h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Ask about portfolios, domains, GitHub sync and themes — or help another developer ship their work.
            </p>
          </div>
          {user ? (
            <NewThreadForm />
          ) : (
            <BoardAuthPrompt next="/board" message="Sign in to post" />
          )}
        </div>

        {/* search */}
        <form action="/board" method="get" className="mt-6 flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search threads…"
            aria-label="Search threads"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
          />
          <Button type="submit" variant="outline" className="h-11">Search</Button>
        </form>

        <div className="mt-6 space-y-3">
          {threads.length === 0 ? (
            <p className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">
              {q ? 'No threads match your search.' : 'No threads yet — start the first discussion.'}
            </p>
          ) : (
            threads.map((t) => {
              const author = byId.get(t.author_id);
              return (
                <Link
                  key={t.id}
                  href={`/board/${t.id}`}
                  className="group block rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold group-hover:text-primary">{t.title}</h2>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.body}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1 rounded-md bg-muted px-2 py-0.5">
                        <MessageSquare className="h-3.5 w-3.5" /> {t.reply_count}
                      </span>
                      <span>{timeAgo(t.last_activity_at)}</span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {t.tags?.slice(0, 4).map((tag) => (
                        <span key={tag} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {author ? (
                        <>
                          {author.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={author.avatar_url} alt="" className="h-5 w-5 rounded-full ring-1 ring-border" />
                          ) : (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                              {(author.full_name || author.username || '?').charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span>{author.full_name || author.username}</span>
                        </>
                      ) : (
                        <span>deleted user</span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>

        <footer className="mt-14 border-t border-border py-8 text-center text-xs text-muted-foreground">
          OUAGcodes · <a href="/" className="underline">ouag.codes</a> · completely free
        </footer>
      </div>
    </main>
  );
}
