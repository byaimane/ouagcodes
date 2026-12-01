'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Pencil, Trash2, X, Power } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { formatPrice, type Offer, type BillingPeriod } from '@/lib/commerce';

interface FormState {
  title: string;
  description: string;
  price: string; // dollars
  currency: string;
  billing_period: BillingPeriod;
  features: string;
  is_active: boolean;
  sort_order: string;
}

const EMPTY: FormState = { title: '', description: '', price: '0', currency: 'usd', billing_period: 'one_time', features: '', is_active: true, sort_order: '0' };

export function OfferManager({ initial }: { initial: Offer[] }) {
  const router = useRouter();
  const [offers, setOffers] = useState<Offer[]>(initial);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  function startCreate() { setEditingId(null); setForm(EMPTY); setError(null); setShowForm(true); }
  function startEdit(o: Offer) {
    setEditingId(o.id);
    setForm({
      title: o.title,
      description: o.description ?? '',
      price: (o.price_cents / 100).toString(),
      currency: o.currency,
      billing_period: o.billing_period,
      features: (o.features ?? []).join(', '),
      is_active: o.is_active,
      sort_order: String(o.sort_order),
    });
    setError(null);
    setShowForm(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        price_cents: Math.max(0, Math.round(Number(form.price || '0') * 100)),
        currency: form.currency.trim().toLowerCase() || 'usd',
        billing_period: form.billing_period,
        features: form.features.split(',').map((s) => s.trim()).filter(Boolean),
        is_active: form.is_active,
        sort_order: Number(form.sort_order || '0'),
      };
      const url = editingId ? `/api/admin/offers/${editingId}` : '/api/admin/offers';
      const res = await fetch(url, { method: editingId ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error ?? 'Save failed.'); return; }
      setShowForm(false); setEditingId(null);
      router.refresh();
      // refetch list cleanly
      const list = await fetch('/api/admin/offers').then((r) => r.json()).catch(() => null);
      if (list?.offers) setOffers(list.offers);
    } finally { setBusy(false); }
  }

  async function toggleActive(o: Offer) {
    setBusy(true);
    try {
      await fetch(`/api/admin/offers/${o.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ is_active: !o.is_active }) });
      const list = await fetch('/api/admin/offers').then((r) => r.json()).catch(() => null);
      if (list?.offers) setOffers(list.offers);
      router.refresh();
    } finally { setBusy(false); }
  }

  async function remove(o: Offer) {
    if (!confirm(`Delete offer "${o.title}"?`)) return;
    setBusy(true);
    try {
      await fetch(`/api/admin/offers/${o.id}`, { method: 'DELETE' });
      setOffers((list) => list.filter((x) => x.id !== o.id));
      router.refresh();
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        {!showForm && <Button onClick={startCreate}><Plus className="h-4 w-4" /> Add offer</Button>}
      </div>

      {showForm && (
        <Card className="mb-5">
          <CardContent className="pt-5">
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2 flex items-center justify-between">
                <h3 className="font-semibold">{editingId ? 'Edit offer' : 'New offer'}</h3>
                <Button type="button" variant="ghost" size="icon" onClick={() => setShowForm(false)} aria-label="Close"><X className="h-4 w-4" /></Button>
              </div>
              <Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Title *" required maxLength={120} className="sm:col-span-2" />
              <Textarea value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Description" rows={2} className="sm:col-span-2" maxLength={2000} />
              <Input value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="Price" inputMode="decimal" />
              <Input value={form.currency} onChange={(e) => set('currency', e.target.value)} placeholder="Currency (usd, eur…)" maxLength={8} />
              <select value={form.billing_period} onChange={(e) => set('billing_period', e.target.value as BillingPeriod)} className="h-11 rounded-lg border border-input bg-background px-3 text-sm">
                <option value="one_time">One-time</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <Input value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} placeholder="Sort order" inputMode="numeric" />
              <Input value={form.features} onChange={(e) => set('features', e.target.value)} placeholder="Features, comma separated" className="sm:col-span-2" />
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Active (visible on /pricing)
              </label>
              {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)} disabled={busy}>Cancel</Button>
                <Button type="submit" disabled={busy || !form.title.trim()}>{busy ? 'Saving…' : 'Save'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {offers.length === 0 && !showForm && <p className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">No offers yet.</p>}
        {offers.map((o) => (
          <div key={o.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{o.title}</h3>
                  <Badge variant="secondary">{formatPrice(o.price_cents, o.currency)}</Badge>
                  <Badge variant="outline">{o.billing_period.replace('_', ' ')}</Badge>
                  {o.is_active ? <Badge className="bg-green-600">active</Badge> : <Badge variant="secondary">inactive</Badge>}
                </div>
                {o.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{o.description}</p>}
                {(o.features ?? []).length > 0 && <p className="mt-1 text-xs text-muted-foreground">{(o.features ?? []).join(' · ')}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" onClick={() => toggleActive(o)} disabled={busy} aria-label="Toggle active" title="Toggle active"><Power className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => startEdit(o)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => remove(o)} disabled={busy} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
