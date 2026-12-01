'use client';

import { useState } from 'react';
import { Mail, User, Calendar, Link as LinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface ContactFormProps {
  portfolioId: string;
  ownerEmail?: string;
  ownerName?: string;
}

export function ContactForm({ portfolioId, ownerEmail, ownerName }: ContactFormProps) {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setStatus('idle');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ portfolioId, ...form }),
      });
      if (!res.ok) { const j = await res.json().catch(() => ({})); setError(j.error ?? 'Failed to send.'); setStatus('error'); return; }
      setForm({ name: '', email: '', subject: '', message: '' });
      setStatus('success');
    } finally { setBusy(false); }
  }

  if (status === 'success') {
    return (
      <Card className="border-green-50 bg-green-50/50 p-6 text-center">
        <CardContent>
          <Mail className="mx-auto mb-3 h-8 w-8 text-green-600" />
          <CardTitle className="text-base">Message sent</CardTitle>
          <p className="text-sm text-muted-foreground">{ownerName ?? 'The owner'} will get back to you at {ownerEmail ?? 'their email'}.</p>
          <Button onClick={() => setStatus('idle')} className="mt-4">Send another</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Contact {ownerName ?? 'the owner'}</CardTitle>
        <CardDescription>Send a message directly from this portfolio.</CardDescription>
      </CardHeader>
      <CardContent>
        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Your name" required maxLength={120}
            />
            <Input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              type="email" placeholder="you@example.com" required maxLength={200}
            />
          </div>
          <Input
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Subject" required maxLength={200}
          />
          <Textarea
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Your message…" rows={4} required maxLength={5000}
          />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" /> Rate limited: 5 messages per 5 minutes
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Sending…' : 'Send message'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
