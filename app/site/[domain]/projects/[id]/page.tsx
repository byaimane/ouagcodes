import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ExternalLink, Clock } from 'lucide-react';
import { getServerUser } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getProject, getProjectComments, addProjectComment } from '@/lib/projects';
import { getLikeStats, toggleLike } from '@/lib/social';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { LikeButton } from '@/components/social/like-button';

export const dynamic = 'force-dynamic';

async function loadPageData(domain: string, id: string) {
  const { project } = await getProject(id);
  if (!project) return null;
  if (!project.portfolios.is_published) return null;
  if (project.portfolios.subdomain !== domain) return null;

  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const { data: profile } = await admin
    .from('profiles')
    .select('id, username, full_name, avatar_url')
    .eq('id', project.portfolios.user_id)
    .maybeSingle();

  const { comments } = await getProjectComments(project.id);
  const likeStats = await getLikeStats('project', project.id);
  return { project, profile: profile ?? null, comments, likeStats };
}

export async function generateMetadata({ params }: { params: Promise<{ domain: string; id: string }> }): Promise<Metadata> {
  const { domain, id } = await params;
  const data = await loadPageData(domain, id);
  if (!data) return { title: 'Project not found', robots: { index: false } };
  const { project, profile } = data;
  return {
    title: `${project.name} — ${profile?.full_name || profile?.username || 'Portfolio'}`,
    description: project.description ?? `A project by ${profile?.full_name || profile?.username}`,
    alternates: { canonical: `https://ouag.codes/${domain}/projects/${id}` },
    openGraph: {
      title: project.name,
      description: project.description ?? undefined,
      type: 'website',
      url: `https://ouag.codes/${domain}/projects/${id}`,
    },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ domain: string; id: string }> }) {
  const { domain, id } = await params;
  const data = await loadPageData(domain, id);
  if (!data) notFound();

  const { project, profile, comments, likeStats } = data;
  const { supabase, user } = await getServerUser();
  const isLoggedIn = Boolean(user);

  async function handleLike() {
    const res = await toggleLike('project', project.id);
    if ('error' in res) return;
    // refresh like stats
    // (page will re-render on navigation; stats update via router.refresh in client ideally)
  }

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link href={`/${domain}`} className="flex items-center gap-2 text-sm font-medium">
            ← {profile?.full_name || profile?.username || 'Portfolio'}
          </Link>
          <a
            href={project.repo_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ExternalLink className="h-4 w-4" /> View on {project.provider === 'gitlab' ? 'GitLab' : 'GitHub'}
          </a>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <p className="mt-1 text-muted-foreground">{project.description ?? 'No description.'}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{project.provider}</Badge>
            {project.is_featured && <Badge>Featured</Badge>}
            <LikeButton targetType="project" targetId={project.id} initialStats={likeStats} />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Stars</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{project.stars}</div></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Forks</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{project.forks}</div></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Language</CardTitle></CardHeader>
            <CardContent><div className="text-lg font-medium">{project.primary_language ?? '—'}</div></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Added</CardTitle></CardHeader>
            <CardContent><div className="text-sm text-muted-foreground">{project.created_at ? new Date(project.created_at).toLocaleDateString() : '—'}</div></CardContent>
          </Card>
        </div>

        {project.description && (
          <div className="mt-6">
            <h2 className="mb-2 text-lg font-bold">Description</h2>
            <div className="whitespace-pre-wrap rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
              {project.description}
            </div>
          </div>
        )}

        {(project.topics ?? []).length > 0 && (
          <div className="mt-6">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Topics</h2>
            <div className="flex flex-wrap gap-2">
              {(project.topics ?? []).map((t) => (
                <span key={t} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{t}</span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <Button asChild className="flex-1">
            <a href={project.repo_url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" /> Repository
            </a>
          </Button>
          {project.live_demo_url && (
            <Button asChild variant="outline">
              <a href={project.live_demo_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> Live demo
              </a>
            </Button>
          )}
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <h2 className="mb-3 text-lg font-bold">
            Comments <Clock className="ml-1 h-4 w-4" /> ({comments.length})
          </h2>
          {isLoggedIn ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const body = formData.get('body') as string;
                const result = await addProjectComment(project.id, body);
                if (!result.ok) return;
                (e.currentTarget as HTMLFormElement).reset();
                // refresh comments by re-fetching via router
                await supabase.from('project_comments').select('id').limit(1);
              }}
              className="space-y-3"
            >
              <Textarea placeholder="Write a comment…" rows={3} required />
              <Button type="submit">Post comment</Button>
            </form>
          ) : (
            <Card className="p-4 text-center text-sm text-muted-foreground">
              <p>Sign in to comment.</p>
            </Card>
          )}
          <div className="mt-4 space-y-3">
            {comments.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No comments yet.</p>
            )}
            {comments.map((c) => (
              <div key={c.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium">{c.author?.full_name || c.author?.username || 'Anonymous'}</span>
                  <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </article>
    </main>
  );
}
