'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, Copy, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

// ============================================================================
// Custom Domain Manager (Pro)
//   input domain; show required CNAME (cname.ouag.codes) + TXT verification;
//   run DNS check via /api/domain/verify (Node dns/promises)
// ============================================================================

const CNAME_TARGET = process.env.NEXT_PUBLIC_CNAME_TARGET || 'cname.ouag.codes';

interface Instructions {
  cname: { host: string; type: string; value: string };
  txt: { host: string; type: string; value: string };
}

export function DomainManager({
  initialDomain,
  verified,
  verificationToken,
}: {
  initialDomain: string | null;
  verified: boolean;
  verificationToken: string | null;
  isPro?: boolean;
}) {
  const [domain, setDomain] = useState(initialDomain ?? '');
  const [instructions, setInstructions] = useState<Instructions | null>(null);
  const [isVerified, setIsVerified] = useState(verified);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [token, setToken] = useState(verificationToken ?? '');

  async function saveDomain() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/domain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ domain }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to save domain');
      setInstructions(json.instructions ?? null);
      setToken(json.verificationToken ?? '');
      setIsVerified(false);
      setMsg('Domain saved. Add the DNS records below, then verify.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function verify() {
    setChecking(true);
    setMsg(null);
    try {
      const res = await fetch('/api/domain/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ domain }) });
      const json = await res.json().catch(() => ({}));
      setIsVerified(Boolean(json.ok));
      setMsg(json.ok ? 'Domain verified! Traffic will route to your portfolio.' : json.reason || 'DNS records not found yet.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Verification failed');
    } finally {
      setChecking(false);
    }
  }

  const txtHost = domain ? `_ouag-verify.${domain}` : '_ouag-verify.<your-domain>';
  const txtValue = token ? `ouag-verify=${token}` : 'ouag-verify=<token>';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Custom Domain
          {isVerified ? <Badge className="bg-green-600">Verified</Badge> : <Badge variant="secondary">Pending</Badge>}
        </CardTitle>
        <CardDescription>Point your domain at OUAGcodes and verify ownership — free for everyone.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="johndoe.dev" value={domain} onChange={(e) => setDomain(e.target.value)} />
          <Button onClick={saveDomain} disabled={saving || !domain.trim()}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}</Button>
        </div>

        {/* DNS records */}
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
          <div className="mb-2 font-semibold">Add these DNS records</div>
          <RecordRow type="CNAME" host={instructions?.cname.host ?? domain ?? '<your-domain>'} value={CNAME_TARGET} />
          <RecordRow type="TXT" host={instructions?.txt.host ?? txtHost} value={instructions?.txt.value ?? txtValue} />
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={verify} disabled={checking || !domain.trim()}>
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Verify DNS
          </Button>
          {isVerified ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
        </div>

        {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
      </CardContent>
    </Card>
  );
}

function RecordRow({ type, host, value }: { type: string; host: string; value: string }) {
  return (
    <div className="mt-1 grid grid-cols-[60px_1fr_1fr_auto] items-center gap-2 rounded bg-background p-2 font-mono">
      <span className="rounded bg-muted px-1.5 py-0.5 text-center font-semibold">{type}</span>
      <span className="truncate">{host}</span>
      <span className="truncate">{value}</span>
      <button type="button" aria-label="Copy" onClick={() => navigator.clipboard?.writeText(`${host} ${type} ${value}`)} className="text-muted-foreground hover:text-foreground">
        <Copy className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
