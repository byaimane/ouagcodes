'use client';

import { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

type Target = 'portfolio' | 'project';

interface LikeButtonProps {
  targetType: Target;
  targetId: string;
  initialStats?: { count: number; liked: boolean };
  className?: string;
}

export function LikeButton({ targetType, targetId, initialStats, className }: LikeButtonProps) {
  const [liked, setLiked] = useState<boolean | null>(initialStats?.liked ?? null);
  const [count, setCount] = useState(initialStats?.count ?? 0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/like/${targetType}/${targetId}`);
        if (cancelled) return;
        const st = await res.json();
        setLiked(st.liked ?? null);
        setCount(st.count ?? count);
      } catch {
        /* ignore */
      }
    })();
    return () => { cancelled = true; };
  }, [targetType, targetId]);

  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch(`/api/like/${targetType}/${targetId}`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return;
      setLiked(json.liked ?? !liked);
      setCount(json.count ?? count);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      onClick={toggle}
      disabled={busy || liked === null}
      variant={liked ? 'default' : 'ghost'}
      className={`flex items-center gap-1.5 ${className ?? ''}`}
      aria-label={liked ? 'Unlike' : 'Like'}
    >
      <Star className="h-4 w-4" fill={liked ? 'currentColor' : 'none'} stroke={liked ? 'none' : 'currentColor'} />
      <span className="text-sm font-medium">{liked ? 'Liked' : 'Like'}</span>
      <Badge variant="secondary" className="ml-1">{count}</Badge>
    </Button>
  );
}
