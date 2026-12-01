'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { User2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface FollowButtonProps {
  userId: string;
  username: string;
  initialStats?: { followers: number; following: number };
}

export function FollowButton({ userId, username, initialStats }: FollowButtonProps) {
  const router = useRouter();
  const [following, setFollowing] = useState<boolean | null>(null);
  const [stats, setStats] = useState<{ followers: number; following: number }>(initialStats ?? { followers: 0, following: 0 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [isRes, stRes] = await Promise.all([
          fetch(`/api/follow/${userId}`),
          fetch(`/api/follow/${userId}`),
        ]);
        if (cancelled) return;
        // GET returns { followers, following, following: bool }
        const st = await stRes.json();
        setStats({ followers: st.followers ?? stats.followers, following: st.following ?? stats.following });
        setFollowing(st.following ?? null);
      } catch {
        /* ignore */
      }
    })();
    return () => { cancelled = true; };
  }, [userId]);

  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch(`/api/follow/${userId}`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return;
      setFollowing(json.following ?? !following);
      setStats((s) => ({ followers: json.followers ?? s.followers, following: s.following }));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      onClick={toggle}
      disabled={busy || following === null}
      variant={following ? 'outline' : 'default'}
      className="flex items-center gap-2"
      aria-label={following ? 'Unfollow' : `Follow ${username}`}
    >
      {busy ? <Clock className="h-4 w-4 animate-spin" /> : <User2 className="h-4 w-4" />}
      {following ? 'Following' : <><User2 className="h-3 w-3 mr-1" />Follow</>}
      <span className="ml-2 text-xs font-medium text-muted-foreground">{stats.followers}</span>
    </Button>
  );
}
