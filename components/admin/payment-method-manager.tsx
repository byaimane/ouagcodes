'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Pencil, Trash2, X, Power } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import type { PaymentMethod, PaymentMethodKind } from '@/lib/commerce';

interface FormState {
  kind: PaymentMethodKind;
  label: string;
  instructions: string;
  payment_url: string;
  is_active: boolean;
  sort_order: string;
  // paypal-specific (folded into `details`)
  paypal_business: string;
  paypal_sandbox: boolean;
  hosted_button_id: string;
  // raw extra details (JSON) for non-paypal kinds
  extra: string;
}

const EMPTY: FormState = {
  kind: 'paypal', label: '', instructions: '', payment_url: '', is_active: true, sort_order: '0',
  paypal_business: '', paypal_sandbox: false, hosted_button_id: '', extra: '',
};

const KINDS: PaymentMethodKind[] = ['paypal', 'bank', 'card', 'crypto', 'other'];

export function PaymentMethodManager({ initial }: { initial: PaymentMethod[] }) {
  const router = useRouter();
  const [items, setItems] = useState<PaymentMethod[]>(initial);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  function startCreate() { setEditingId(null); setForm(EMPTY); setError(null); setShowForm(true); }
  function startEdit(pm: PaymentMethod) {
    setEditingId(pm.id);
    const d = pm.details ?? {};
    const { paypal_business, paypal_sandbox, hosted_button_id, paypal_email, ...rest } = d as Record<string, unknown>;
    setForm({
      kind: pm.kind,
      label: pm.label,
      instructions: pm.instructions ?? '',
      payment_url: pm.payment_url ?? '',
      is_active: pm.is_active,
      sort_order: String(pm.sort_order),
      paypal_business: String(paypal_business ?? paypal_email ?? ''),
      paypal_sandbox: Boolean(paypal_sandbox),
      hosted_button_id: String(hosted_button_id ?? ''),
      extra: Object.keys(rest).length ? JSON.stringify(rest, null, 2) : '',
    });
    setError(null);
    setShowForm(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      let extraObj: Record<string, unknown> = {};
      if (form.extra.trim()) {
        try { extraObj = JSON.parse(form.extra); } catch { setError('Extra details must be valid JSON.'); setBusy(false); return; }
      }
      const details: Record<string, unknown> = { ...extraObj };
      if (form.kind === 'paypal') {
        if (form.paypal_business.trim()) details.paypal_business = form.paypal_business.trim();
        details.paypal_sandbox = form.paypal_sandbox;
        if (form.hosted_button_id.trim()) details.hosted_button_id = form.hosted_button_id.trim();
      }
      const payload = {
        kind: form.kind,
        label: form.label.trim(),
        instructions: form.instructions.trim() || null,
        payment_url: form.payment_url.trim() || null,
        details,
        is_active: form.is_active,
        sort_order: Number(form.sort_order || '0'),
      };
      const url = editingId ? `/api/admin/payment-methods/${editingId}` : '/api/admin/payment-methods';
      const res = await fetch(url, { method: editingId ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error ?? 'Save failed.'); return; }
      setShowForm(false); setEditingId(null);
      const list = await fetch('/api/admin/payment-methods').then((r) => r.json()).catch(() => null);
      if (list?.payment_methods) setItems(list.payment_methods);
      router.refresh();
    } finally { setBusy(false); }
  }

  async function toggleActive(pm: PaymentMethod) {
    setBusy(true);
    try {
      await fetch(`/api/admin/payment-methods/${pm.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ is_active: !pm.is_active }) });
      const list = await fetch('/api/admin/payment-methods').then((r) => r.json()).catch(() => null);
      if (list?.payment_methods) setItems(list.payment_methods);
      router.refresh();
    } finally { setBusy(false); }
  }

  async function remove(pm: PaymentMethod) {
    if (!confirm(`Delete payment method "${pm.label}"?`)) return;
    setBusy(true);
    try {
      await fetch(`/api/admin/payment-methods/${pm.id}`, { method: 'DELETE' });
      setItems((list) => list.filter((x) => x.id !== pm.id));
      router.refresh();
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        {!showForm && <Button onClick={startCreate}><Plus className="h-4 w-4" /> Add payment method</Button>}
      </div>

      {showForm && (
        <Card className="mb-5">
          <CardContent className="pt-5">
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2 flex items-center justify-between">
                <h3 className="font-semibold">{editingId ? 'Edit payment method' : 'New payment method'}</h3>
                <Button type="button" variant="ghost" size="icon" onClick={() => setShowForm(false)} aria-label="Close"><X className="h-4 w-4" /></Button>
              </div>
              <select value={form.kind} onChange={(e) => set('kind', e.target.value as PaymentMethodKind)} className="h-11 rounded-lg border border-input bg-background px-3 text-sm">
                {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
              <Input value={form.label} onChange={(e) => set('label', e.target.value)} placeholder="Label * (e.g. PayPal, Bank transfer)" required maxLength={120} />
              <Textarea value={form.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder="Instructions shown to payers (e.g. memo, IBAN…)" rows={2} className="sm:col-span-2" maxLength={4000} />
              <Input value={form.payment_url} onChange={(e) => set('payment_url', e.target.value)} placeholder="External payment link (optional)" type="url" className="sm:col-span-2" maxLength={500} />

              {form.kind === 'paypal' && (
                <>
                  <Input value={form.paypal_business} onChange={(e) => set('paypal_business', e.target.value)} placeholder="PayPal business email *" maxLength={200} />
                  <Input value={form.hosted_button_id} onChange={(e) => set('hosted_button_id', e.target.value)} placeholder="PayPal hosted button id (optional)" maxLength={200} />
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.paypal_sandbox} onChange={(e) => set('paypal_sandbox', e.target.checked)} /> Sandbox (test) PayPal</label>
                </>
              )}

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Extra details (JSON, optional)</label>
                <Textarea value={form.extra} onChange={(e) => set('extra', e.target.value)} placeholder='{"iban":"FR76…","swift":"…"}' rows={2} className="font-mono text-xs" />
              </div>
              <Input value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} placeholder="Sort order" inputMode="numeric" className="sm:col-span-2" />
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Active</label>

              {error && <p className="text-sm text-red-500 sm:col-span-2">{error}</p>}
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)} disabled={busy}>Cancel</Button>
                <Button type="submit" disabled={busy || !form.label.trim()}>{busy ? 'Saving…' : 'Save'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {items.length === 0 && !showForm && <p className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">No payment methods yet.</p>}
        {items.map((pm) => (
          <div key={pm.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{pm.label}</h3>
                  <Badge variant="secondary">{pm.kind}</Badge>
                  {pm.is_active ? <Badge className="bg-green-600">active</Badge> : <Badge variant="secondary">inactive</Badge>}
                  {pm.kind === 'paypal' && Boolean((pm.details ?? {}).paypal_business ?? (pm.details ?? {}).paypal_email) && <Badge variant="outline">PayPal ✓</Badge>}
                </div>
                {pm.instructions && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{pm.instructions}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" onClick={() => toggleActive(pm)} disabled={busy} aria-label="Toggle active" title="Toggle active"><Power className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => startEdit(pm)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => remove(pm)} disabled={busy} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
