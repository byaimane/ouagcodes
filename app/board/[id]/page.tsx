import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { getServerUser } from '@/lib/supabase/server';
import { timeAgo } from '@/lib/format';
import { ReplyForm, BoardAuthPrompt, DeleteButton } from '@/components/board/board-actions';
import type { Profile } from '@/types/portfolio';

export const dynamic = 'force-dynamic';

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

interface ReplyRow {
  id: string;
  thread_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

async function loadThread(supabase: Awaited<ReturnType<typeof getServerUser>>['supabase'], id: string) {
  const { data: thread } = await supabase.from('board_threads').select('*').eq('id', id).maybeSingle();
  if (!thread) return { thread: null as ThreadRow | null, replies: [] as ReplyRow[], byId: new Map<string, Profile>() };

  const { data: replies } = await supabase
    .from('board_replies')
    .select('*')
    .eq('thread_id', id)
    .order('created_at', { ascending: true })
    .limit(200);

  const t = thread as ThreadRow;
  const r = (replies ?? []) as ReplyRow[];
  const ids = [...new Set([t.author_id, ...r.map((x) => x.author_id)])];
  const { data: profileRows } = await supabase
    .from('profiles')
    .select('id,username,full_name,avatar_url')
    .in('id', ids);
  const byId = new Map<string, Profile>(((profileRows ?? []) as Profile[]).map((p) => [p.id, p]));

  return { thread: t, replies: r, byId };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await getServerUser();
  const { thread } = await loadThread(supabase, id);
  if (!thread) return { title: 'Thread not found' };
  return {
    title: `${thread.title} · Discussion`,
    alternates: { canonical: `/board/${thread.id}` },
  };
}

function AuthorLine({ profile }: { profile?: Profile }) {
  if (!profile) return <span className="text-xs text-muted-foreground">deleted user</span>;
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {profile.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar_url} alt="" className="h-5 w-5 rounded-full ring-1 ring-border" />
      ) : (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
          {(profile.full_name || profile.username || '?').charAt(0).toUpperCase()}
        </span>
      )}
      <span>{profile.full_name || profile.username}</span>
    </span>
  );
}

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getServerUser();
  const { thread, replies, byId } = await loadThread(supabase, id);
  if (!thread) notFound();

  const isThreadOwner = user?.id === thread.author_id;

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link href="/board" className="flex items-center gap-2 text-sm font-medium">
            <ArrowLeft className="h-4 w-4" /> Discussion board
          </Link>
          <a href="/" className="text-sm text-muted-foreground hover:text-foreground">ouag.codes</a>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-5 py-8">
        <div className="flex flex-wrap gap-1.5">
          {thread.tags?.map((tag) => (
            <span key={tag} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{tag}</span>
          ))}
        </div>
        <div className="mt-2 flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{thread.title}</h1>
          {isThreadOwner && <DeleteButton threadId={thread.id} />}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <AuthorLine profile={byId.get(thread.author_id)} />
          <span className="text-xs text-muted-foreground">
            {timeAgo(thread.created_at)} · <MessageSquare className="inline h-3.5 w-3.5" /> {replies.length}
          </span>
        </div>

        <div className="mt-4 whitespace-pre-wrap rounded-xl border border-border bg-card p-4 text-sm leading-relaxed">
          {thread.body}
        </div>

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
        </h2>

        <div className="mt-3 space-y-3">
          {replies.map((r) => (
            <div key={r.id} className="rounded-xl border border-border bg-background p-4">
              <div className="flex items-center justify-between gap-2">
                <AuthorLine profile={byId.get(r.author_id)} />
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">{timeAgo(r.created_at)}</span>
                  {user?.id === r.author_id && <DeleteButton threadId={thread.id} replyId={r.id} />}
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{r.body}</p>
            </div>
          ))}
          {replies.length === 0 && (
            <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
              No replies yet — be the first to answer.
            </p>
          )}
        </div>

        <div className="mt-8">
          {user ? (
            <ReplyForm threadId={thread.id} />
          ) : (
            <BoardAuthPrompt next={`/board/${thread.id}`} message="Sign in to reply" />
          )}
        </div>
      </article>

      <footer className="mx-auto max-w-3xl border-t border-border px-5 py-8 text-center text-xs text-muted-foreground">
        OUAGcodes · <a href="/" className="underline">ouag.codes</a> · completely free
      </footer>
    </main>
  );
}
