'use client';

import Link from 'next/link';
import { Star, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Testimonial {
  id: string;
  author_name: string;
  author_handle: string | null;
  author_avatar: string | null;
  body: string;
  rating: number;
}

interface TestimonialsProps {
  testimonials: Testimonial[];
  ownerName?: string;
}

export function Testimonials({ testimonials, ownerName }: TestimonialsProps) {
  if (testimonials.length === 0) return null;
  return (
    <section className="mb-8">
      <h2 className="mb-4 text-lg font-bold">What people say <User className="ml-1 h-4 w-4" /></h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {testimonials.map((t) => (
          <div key={t.id} className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              {t.author_avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.author_avatar} alt="" className="h-8 w-8 rounded-full ring-1 ring-border" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {t.author_name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <div className="text-sm font-medium">{t.author_name}</div>
                {t.author_handle && <div className="text-xs text-muted-foreground">@{t.author_handle}</div>}
              </div>
            </div>
            <div className="flex items-center gap-1 mb-3">
              {[1, 2, 3, 4, 5].map((r) => (
                <Star key={r} className={`h-4 w-4 ${r <= t.rating ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground'}`} />
              ))}
              <span className="ml-1 text-xs text-muted-foreground">{t.rating}</span>
            </div>
            <p className="text-sm italic text-muted-foreground line-clamp-3">{t.body}</p>
            <Badge variant="secondary">Verified</Badge>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <Link href={`/#testimonials`} className="text-sm text-muted-foreground hover:text-foreground underline">
          All testimonials
        </Link>
      </div>
    </section>
  );
}
