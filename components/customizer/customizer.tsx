'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown, Star, Save, GripVertical } from 'lucide-react';
import type { PortfolioView, SyncedProject, ThemeId, WorkExperience, SocialLinks } from '@/types/portfolio';
import { THEMES, canUseTheme } from '@/lib/themes';
import { PortfolioTemplate } from '@/components/templates/portfolio-template';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyncButton } from '@/components/sync-button';

// ============================================================================
// Split-Screen Portfolio Customizer (Creator Studio)
//   LEFT: edit bio, reorder featured repos, work experience, custom links, theme
//   RIGHT: live responsive preview of the selected template
// ============================================================================

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function Customizer({ initial }: { initial: PortfolioView }) {
  const [fullName, setFullName] = useState(initial.profile.full_name ?? '');
  const [headline, setHeadline] = useState(initial.profile.headline ?? '');
  const [bio, setBio] = useState(initial.profile.bio ?? '');
  const [location, setLocation] = useState(initial.profile.location ?? '');
  const [themeId, setThemeId] = useState<ThemeId>(initial.portfolio.theme_id);
  const [accent, setAccent] = useState(initial.portfolio.accent_color || '#6366f1');
  const [isPublished, setIsPublished] = useState(initial.portfolio.is_published);
  const [social, setSocial] = useState<SocialLinks>(initial.portfolio.social_links ?? {});
  const [skills, setSkills] = useState<string[]>(initial.portfolio.skills ?? []);
  const [experience, setExperience] = useState<WorkExperience[]>(initial.portfolio.work_experience ?? []);
  const [projects, setProjects] = useState<SyncedProject[]>(initial.projects);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);

  const isPro = initial.isPro;

  // live preview view-model
  const preview = useMemo<PortfolioView>(() => {
    const sorted = [...projects].sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.display_order - b.display_order);
    return {
      ...initial,
      profile: { ...initial.profile, full_name: fullName, headline, bio, location },
      portfolio: {
        ...initial.portfolio,
        theme_id: themeId,
        accent_color: accent,
        is_published: isPublished,
        social_links: social,
        skills,
        work_experience: experience,
      },
      projects: sorted,
    };
  }, [initial, fullName, headline, bio, location, themeId, accent, isPublished, social, skills, experience, projects]);

  // ---- project ordering / featuring --------------------------------------
  function persistProjects(next: SyncedProject[]) {
    setProjects(next);
    // persist curation
    fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        updates: next.map((p, i) => ({ id: p.id, is_featured: p.is_featured, display_order: i })),
      }),
    }).catch(() => undefined);
  }

  function toggleFeatured(id: string) {
    persistProjects(projects.map((p) => (p.id === id ? { ...p, is_featured: !p.is_featured } : p)));
  }

  function move(id: string, dir: -1 | 1) {
    const ordered = [...projects].sort((a, b) => a.display_order - b.display_order);
    const idx = ordered.findIndex((p) => p.id === id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= ordered.length) return;
    [ordered[idx], ordered[swap]] = [ordered[swap], ordered[idx]];
    persistProjects(ordered.map((p, i) => ({ ...p, display_order: i })));
  }

  // native drag-and-drop reorder
  const [dragId, setDragId] = useState<string | null>(null);
  function onDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const ordered = [...projects].sort((a, b) => a.display_order - b.display_order);
    const from = ordered.findIndex((p) => p.id === dragId);
    const to = ordered.findIndex((p) => p.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to, 0, moved);
    persistProjects(ordered.map((p, i) => ({ ...p, display_order: i })));
    setDragId(null);
  }

  // ---- work experience ----------------------------------------------------
  function addExperience() {
    setExperience((e) => [
      ...e,
      { id: crypto.randomUUID(), role: '', company: '', start_date: '', end_date: null, current: false, description: '', highlights: [] },
    ]);
  }
  function updateExperience(id: string, patch: Partial<WorkExperience>) {
    setExperience((e) => e.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function removeExperience(id: string) {
    setExperience((e) => e.filter((x) => x.id !== id));
  }

  // ---- social links -------------------------------------------------------
  function setSocialKey(key: string, value: string) {
    setSocial((s) => ({ ...s, [key]: value }));
  }

  // ---- save ---------------------------------------------------------------
  async function save() {
    setSaveState('saving');
    setError(null);
    try {
      const res = await fetch('/api/portfolio', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: { full_name: fullName, headline, bio, location },
          portfolio: { theme_id: themeId, accent_color: accent, is_published: isPublished, social_links: social, skills, work_experience: experience },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setSaveState('saved');
      setTimeout(() => setSaveState('idle'), 2000);
    } catch (err) {
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }

  const orderedProjects = [...projects].sort((a, b) => a.display_order - b.display_order);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 lg:h-[calc(100vh-4rem)]">
      {/* ---------------- LEFT: editor ---------------- */}
      <div className="overflow-y-auto border-r border-border bg-background p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Creator Studio</h2>
          <Button onClick={save} disabled={saveState === 'saving'} size="sm">
            <Save className="h-4 w-4" />
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : 'Save'}
          </Button>
        </div>
        {error && <p className="mb-3 rounded bg-red-500/10 px-3 py-2 text-xs text-red-500">{error}</p>}

        <div className="mb-4 flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <div className="text-sm font-medium">Sync from {initial.portfolio.provider ?? 'provider'}</div>
            <div className="text-xs text-muted-foreground">
              {initial.portfolio.last_synced_at ? `Last synced ${new Date(initial.portfolio.last_synced_at).toLocaleString()}` : 'Not synced yet'}
            </div>
          </div>
          <SyncButton provider={initial.portfolio.provider} />
        </div>

        {/* Profile */}
        <Card className="mb-4">
          <CardHeader className="pb-3"><CardTitle className="text-base">Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Field label="Full name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
            <Field label="Headline"><Input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="e.g. Full-Stack Engineer" /></Field>
            <Field label="Bio"><Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} /></Field>
            <Field label="Location"><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, Country" /></Field>
            <Field label="Skills (comma separated)">
              <Input
                value={skills.join(', ')}
                onChange={(e) => setSkills(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                placeholder="TypeScript, React, Node.js"
              />
            </Field>
          </CardContent>
        </Card>

        {/* Theme */}
        <Card className="mb-4">
          <CardHeader className="pb-3"><CardTitle className="text-base">Theme</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((t) => {
                const allowed = canUseTheme(t.id, isPro);
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={!allowed}
                    onClick={() => setThemeId(t.id)}
                    className={`rounded-lg border p-2 text-left text-xs transition ${
                      themeId === t.id ? 'border-primary ring-1 ring-primary' : 'border-border'
                    } ${!allowed ? 'cursor-not-allowed opacity-50' : 'hover:bg-accent'}`}
                  >
                    <div className="mb-1 h-8 rounded" style={{ background: t.previewBg, border: `1px solid ${t.previewAccent}` }} />
                    <div className="flex items-center justify-between font-medium">
                      {t.name}
                      {t.premium && <Badge variant="pro">Pro</Badge>}
                    </div>
                  </button>
                );
              })}
            </div>
            <Field label="Accent color">
              <div className="flex items-center gap-2">
                <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-12 rounded border border-input" />
                <Input value={accent} onChange={(e) => setAccent(e.target.value)} className="font-mono" />
              </div>
            </Field>
            <div className="flex items-center justify-between">
              <Label>Published</Label>
              <Switch checked={isPublished} onCheckedChange={setIsPublished} />
            </div>
          </CardContent>
        </Card>

        {/* Custom links / social */}
        <Card className="mb-4">
          <CardHeader className="pb-3"><CardTitle className="text-base">Custom links</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(['github', 'gitlab', 'website', 'twitter', 'linkedin', 'email', 'youtube', 'discord'] as const).map((key) => (
              <Field key={key} label={key}>
                <Input value={social[key] ?? ''} onChange={(e) => setSocialKey(key, e.target.value)} placeholder={`https://… or ${key}`} />
              </Field>
            ))}
          </CardContent>
        </Card>

        {/* Work experience */}
        <Card className="mb-4">
          <CardHeader className="flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Work experience</CardTitle>
            <Button size="sm" variant="outline" onClick={addExperience}><Plus className="h-4 w-4" /> Add</Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {experience.length === 0 && <p className="text-xs text-muted-foreground">No experience added.</p>}
            {experience.map((e) => (
              <div key={e.id} className="rounded-lg border border-border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Role" value={e.role} onChange={(ev) => updateExperience(e.id, { role: ev.target.value })} />
                  <Input placeholder="Company" value={e.company} onChange={(ev) => updateExperience(e.id, { company: ev.target.value })} />
                  <Input placeholder="Start (YYYY-MM)" value={e.start_date ?? ''} onChange={(ev) => updateExperience(e.id, { start_date: ev.target.value })} />
                  <Input placeholder="End (YYYY-MM)" value={e.end_date ?? ''} onChange={(ev) => updateExperience(e.id, { end_date: ev.target.value })} disabled={e.current} />
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={e.current ?? false} onChange={(ev) => updateExperience(e.id, { current: ev.target.checked })} /> Currently working here
                </label>
                <Textarea className="mt-2" placeholder="Description" value={e.description ?? ''} onChange={(ev) => updateExperience(e.id, { description: ev.target.value })} rows={2} />
                <div className="mt-2 flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => removeExperience(e.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Featured repos reorder */}
        <Card className="mb-4">
          <CardHeader className="pb-3"><CardTitle className="text-base">Featured repos</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {orderedProjects.length === 0 && <p className="text-xs text-muted-foreground">Sync to import repositories.</p>}
            {orderedProjects.map((p, i) => (
              <div
                key={p.id}
                draggable
                onDragStart={() => setDragId(p.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop(p.id)}
                className="flex items-center gap-2 rounded-lg border border-border bg-card p-2"
              >
                <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" />
                <button type="button" onClick={() => toggleFeatured(p.id)} aria-label="Toggle featured" className={p.is_featured ? 'text-yellow-500' : 'text-muted-foreground'}>
                  <Star className="h-4 w-4" fill={p.is_featured ? 'currentColor' : 'none'} />
                </button>
                <span className="flex-1 truncate text-sm">{p.name}</span>
                <span className="text-xs text-muted-foreground">★{p.stars}</span>
                <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(p.id, -1)}><ChevronUp className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" disabled={i === orderedProjects.length - 1} onClick={() => move(p.id, 1)}><ChevronDown className="h-4 w-4" /></Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* ---------------- RIGHT: live preview ---------------- */}
      <div className="overflow-y-auto bg-muted/30 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Live preview</span>
          <span className="rounded bg-background px-2 py-0.5 font-mono text-xs text-muted-foreground">{initial.domain}</span>
        </div>
        {/* responsive scaling container */}
        <motion.div
          key={themeId}
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 1 }}
          className="origin-top overflow-hidden rounded-xl border border-border bg-background shadow-sm"
          style={{ transform: 'scale(0.9)', width: '111%' }}
        >
          <div className="pointer-events-none select-none">
            <PortfolioTemplate view={preview} />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="capitalize">{label}</Label>
      {children}
    </div>
  );
}

