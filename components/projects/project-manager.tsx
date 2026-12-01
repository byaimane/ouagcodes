'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Pencil, Trash2, ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import type { SyncedProject } from '@/types/portfolio';

interface FormState {
  name: string;
  repo_url: string;
  description: string;
  live_demo_url: string;
  primary_language: string;
  stars: string;
  forks: string;
  topics: string;
  is_featured: boolean;
}

const EMPTY: FormState = {
  name: '',
  repo_url: '',
  description: '',
  live_demo_url: '',
  primary_language: '',
  stars: '',
  forks: '',
  topics: '',
  is_featured: false,
};

function fromProject(p: SyncedProject): FormState {
  return {
    name: p.name,
    repo_url: p.repo_url,
    description: p.description ?? '',
    live_demo_url: p.live_demo_url ?? '',
    primary_language: p.primary_language ?? '',
    stars: String(p.stars ?? 0),
    forks: String(p.forks ?? 0),
    topics: (p.topics ?? []).join(', '),
    is_featured: p.is_featured,
  };
}

/**
 * Manual repo / project directory: add, edit, remove entries that appear on
 * your portfolio and in the public OUAGcodes directory.
 */
export function ProjectManager({ initial }: { initial: SyncedProject[] }) {
  const router = useRouter();
  const [projects, setProjects] = useState<SyncedProject[]>(initial);
  // add-by-git-link
  const [gitUrl, setGitUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [gitError, setGitError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function importGit() {
    if (!gitUrl.trim()) return;
    setImporting(true); setGitError(null);
    try {
      const res = await fetch('/api/projects/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repo_url: gitUrl.trim(), create: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setGitError(json.error ?? 'Import failed.'); return; }
      setProjects((list) => [...list, json.project as SyncedProject]);
      setGitUrl('');
      router.refresh();
    } finally { setImporting(false); }
  }

  const set = (key: keyof FormState, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }));

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY);
    setError(null);
    setShowForm(true);
  }

  function startEdit(p: SyncedProject) {
    setEditingId(p.id);
    setForm(fromProject(p));
    setError(null);
    setShowForm(true);
  }

  function cancel() {
    setShowForm(false);
    setEditingId(null);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        repo_url: form.repo_url.trim(),
        description: form.description.trim() || undefined,
        live_demo_url: form.live_demo_url.trim() || undefined,
        primary_language: form.primary_language.trim() || undefined,
        stars: form.stars === '' ? 0 : Number(form.stars),
        forks: form.forks === '' ? 0 : Number(form.forks),
        topics: form.topics
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10),
        is_featured: form.is_featured,
      };

      if (editingId) {
        const res = await fetch(`/api/projects/${editingId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            description: payload.description ?? null,
            live_demo_url: payload.live_demo_url ?? null,
            primary_language: payload.primary_language ?? null,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error?.name?.[0] ?? json.error?.repo_url?.[0] ?? json.error ?? 'Update failed.');
          return;
        }
        setProjects((list) =>
          list.map((p) =>
            p.id === editingId
              ? {
                  ...p,
                  name: payload.name,
                  repo_url: payload.repo_url,
                  description: payload.description ?? null,
                  live_demo_url: payload.live_demo_url ?? null,
                  primary_language: payload.primary_language ?? null,
                  stars: payload.stars,
                  forks: payload.forks,
                  topics: payload.topics,
                  is_featured: payload.is_featured,
                }
              : p,
          ),
        );
      } else {
        const res = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'create', project: payload }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error?.project?.name?.[0] ?? json.error?.project?.repo_url?.[0] ?? json.error ?? 'Add failed.');
          return;
        }
        setProjects((list) => [...list, json.project as SyncedProject]);
      }
      cancel();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: SyncedProject) {
    if (!confirm(`Delete "${p.name}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${p.id}`, { method: 'DELETE' });
      if (res.ok) {
        setProjects((list) => list.filter((x) => x.id !== p.id));
        router.refresh();
      } else {
        const json = await res.json().catch(() => ({}));
        setError(json.error ?? 'Delete failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {/* Add a repo by git link — import everything about it */}
      <div className="mb-5 rounded-xl border border-dashed border-border p-4">
        <h3 className="text-sm font-semibold">Add a repo by git link</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Paste any public GitHub or GitLab repo — we import name, description, stars, forks, language, topics, homepage & more.
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            value={gitUrl}
            onChange={(e) => setGitUrl(e.target.value)}
            placeholder="https://github.com/owner/repo or https://gitlab.com/owner/repo"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); importGit(); } }}
            className="flex-1"
          />
          <Button onClick={importGit} disabled={importing || !gitUrl.trim()}>
            {importing ? 'Importing…' : 'Import & add'}
          </Button>
        </div>
        {gitError && <p className="mt-2 text-sm text-red-500">{gitError}</p>}
      </div>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {projects.length} {projects.length === 1 ? 'project' : 'projects'} · shown on your portfolio & the public
          directory
        </p>
        {!showForm && (
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" /> Add repo / project
          </Button>
        )}
      </div>

      {showForm && (
        <Card className="mb-5">
          <CardContent className="pt-5">
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2 flex items-center justify-between">
                <h3 className="font-semibold">{editingId ? 'Edit project' : 'Add a repo or project'}</h3>
                <Button type="button" variant="ghost" size="icon" onClick={cancel} aria-label="Close">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Name *" required maxLength={120} />
              <Input
                value={form.repo_url}
                onChange={(e) => set('repo_url', e.target.value)}
                placeholder="https://github.com/you/repo *"
                type="url"
                required
                maxLength={500}
              />
              <Textarea
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                placeholder="Short description"
                rows={2}
                maxLength={1000}
                className="sm:col-span-2"
              />
              <Input
                value={form.live_demo_url}
                onChange={(e) => set('live_demo_url', e.target.value)}
                placeholder="Live demo URL (optional)"
                type="url"
                maxLength={500}
              />
              <Input
                value={form.primary_language}
                onChange={(e) => set('primary_language', e.target.value)}
                placeholder="Primary language (e.g. TypeScript)"
                maxLength={60}
              />
              <Input
                value={form.stars}
                onChange={(e) => set('stars', e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Stars"
                inputMode="numeric"
              />
              <Input
                value={form.forks}
                onChange={(e) => set('forks', e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Forks"
                inputMode="numeric"
              />
              <Input
                value={form.topics}
                onChange={(e) => set('topics', e.target.value)}
                placeholder="Topics, comma separated (ai, cli, nextjs)"
                maxLength={500}
                className="sm:col-span-2"
              />
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={form.is_featured} onChange={(e) => set('is_featured', e.target.checked)} />
                Feature on top of my portfolio
              </label>

              {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}

              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="ghost" onClick={cancel} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy || !form.name.trim() || !form.repo_url.trim()}>
                  {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add project'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {projects.length === 0 && !showForm && (
          <p className="rounded-lg border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
            No projects yet — add a repo or project manually, or connect GitHub to import automatically.
          </p>
        )}
        {projects.map((p) => (
          <div key={p.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-semibold">{p.name}</h3>
                  <Badge variant="secondary">{p.provider === 'manual' ? 'manual' : p.provider}</Badge>
                  {p.is_featured && <Badge className="bg-yellow-600">featured</Badge>}
                  {p.primary_language && <Badge variant="outline">{p.primary_language}</Badge>}
                </div>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>★ {p.stars}</span>
                  <span>⑂ {p.forks}</span>
                  {(p.topics ?? []).slice(0, 5).map((t) => (
                    <span key={t} className="rounded-md bg-muted px-1.5 py-0.5">{t}</span>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button asChild variant="ghost" size="icon" aria-label="Open repo">
                  <a href={p.repo_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
                <Button variant="ghost" size="icon" onClick={() => startEdit(p)} aria-label="Edit">
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => remove(p)} disabled={busy} aria-label="Delete">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
