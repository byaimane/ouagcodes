'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, ShieldCheck, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { timeAgo } from '@/lib/format';

interface AdminUser {
  id: string;
  email: string | null;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  provider: string | null;
  portfolio_subdomain: string | null;
  portfolio_published: boolean | null;
  plan_tier: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  banned_until: string | null;
  is_banned: boolean;
  is_admin: boolean;
}

export function UserAdmin({ initial, currentUserId }: { initial: AdminUser[]; currentUserId: string }) {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>(initial);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload(query = q) {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`).then((r) => r.json()).catch(() => null);
    if (res?.users) setUsers(res.users);
  }

  async function call(id: string, init: RequestInit, confirmMsg?: string) {
    if (confirmMsg && !confirm(confirmMsg)) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/admin/users/${id}`, init);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error ?? 'Action failed.'); return; }
      await reload();
      router.refresh();
    } finally { setBusy(false); }
  }

  const visible = users.filter((u) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (u.email ?? '').toLowerCase().includes(s) || (u.username ?? '').toLowerCase().includes(s) ||
      (u.full_name ?? '').toLowerCase().includes(s) || (u.portfolio_subdomain ?? '').toLowerCase().includes(s);
  });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter users (email, name, handle)…"
          className="h-11 w-full max-w-sm rounded-lg border border-input bg-background px-3 text-sm"
        />
        <span className="text-xs text-muted-foreground">{visible.length} / {users.length} users</span>
      </div>
      {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Portfolio</th>
              <th className="p-3">Provider</th>
              <th className="p-3">Joined</th>
              <th className="p-3">Last seen</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No users match.</td></tr>}
            {visible.map((u) => (
              <tr key={u.id} className="border-t border-border align-top">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    {u.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={u.avatar_url} alt="" className="h-7 w-7 rounded-full ring-1 ring-border" />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {(u.full_name || u.username || u.email || '?').charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 truncate font-medium">
                        {u.full_name || u.username || '—'}
                        {u.is_admin && <Badge className="bg-indigo-600 text-[10px]"><ShieldCheck className="mr-0.5 h-3 w-3" />admin</Badge>}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                    </div>
                  </div>
                </td>
                <td className="p-3">
                  {u.portfolio_subdomain ? (
                    <a href={`https://ouag.codes/${u.portfolio_subdomain}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-foreground text-muted-foreground">
                      /{u.portfolio_subdomain} <ExternalLink className="h-3 w-3" />
                      {u.portfolio_published === false && <span className="text-[10px]">(draft)</span>}
                    </a>
                  ) : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="p-3"><Badge variant="secondary">{u.provider ?? '—'}</Badge></td>
                <td className="p-3 text-muted-foreground">{u.created_at ? timeAgo(u.created_at) : '—'}</td>
                <td className="p-3 text-muted-foreground">{u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : 'never'}</td>
                <td className="p-3">
                  {u.is_banned ? <Badge variant="destructive">banned</Badge> : <Badge className="bg-green-600">active</Badge>}
                  {u.id === currentUserId && <div className="mt-1 text-[10px] text-muted-foreground">you</div>}
                </td>
                <td className="p-3">
                  <div className="flex items-center justify-end gap-1">
                    {u.is_banned ? (
                      <Button variant="outline" size="sm" disabled={busy || u.id === currentUserId} onClick={() => call(u.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'unban' }) })}>
                        Unban
                      </Button>
                    ) : (
                      <>
                        <Button variant="outline" size="sm" disabled={busy || u.id === currentUserId}
                          onClick={() => call(u.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'ban', ban_duration: '24h' }) }, `Ban ${u.email ?? u.username} for 24h?`)}>
                          <Ban className="h-3.5 w-3.5" /> 24h
                        </Button>
                        <Button variant="outline" size="sm" disabled={busy || u.id === currentUserId}
                          onClick={() => call(u.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'ban', ban_duration: 'permanent' }) }, `PERMANENTLY ban ${u.email ?? u.username}?`)}>
                          Ban
                        </Button>
                      </>
                    )}
                    <Button variant="ghost" size="icon" disabled={busy || u.id === currentUserId}
                      onClick={() => call(u.id, { method: 'DELETE' }, `DELETE user ${u.email ?? u.username}? This removes their profile + portfolio. Cannot be undone.`)} aria-label="Delete user">
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
