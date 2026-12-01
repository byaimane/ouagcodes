'use client';

import Link from 'next/link';
import { FileText, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { timeAgo } from '@/lib/format';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  body: string;
  cover_image: string | null;
  created_at: string;
}

interface BlogListProps {
  posts: BlogPost[];
  portfolioSubdomain: string;
  ownerName?: string;
}

export function BlogList({ posts, portfolioSubdomain, ownerName }: BlogListProps) {
  if (posts.length === 0) return null;
  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">Blog</h2>
        <Link href={`/${portfolioSubdomain}/blog`} className="text-sm text-muted-foreground hover:text-foreground">
          All posts <Clock className="ml-1 h-3 w-3" />
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <Card key={post.id} className="hover:shadow-md transition-shadow">
            {post.cover_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={post.cover_image} alt="" className="h-36 w-full object-cover rounded-t-lg" />
            ) : (
              <div className="h-36 w-full rounded-t-lg bg-muted flex items-center justify-center">
                <FileText className="h-10 w-10 text-muted-foreground" />
              </div>
            )}
            <CardContent className="p-4">
              <Link href={`/${portfolioSubdomain}/blog/${post.slug}`} className="block">
                <h3 className="font-semibold line-clamp-1">{post.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{post.body}</p>
              </Link>
              <span className="text-xs text-muted-foreground">{timeAgo(post.created_at)}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
