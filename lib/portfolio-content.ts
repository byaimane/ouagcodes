// ============================================================================
// Blog posts + testimonials (portfolio content)
// ============================================================================

import { createSupabaseAdminClient } from './supabase/admin';
import { getServerUser } from './supabase/server';

export interface BlogPost {
  id: string;
  portfolio_id: string;
  title: string;
  slug: string;
  body: string;
  cover_image: string | null;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Testimonial {
  id: string;
  portfolio_id: string;
  author_name: string;
  author_handle: string | null;
  author_avatar: string | null;
  body: string;
  rating: number;
  is_published: boolean;
  created_at: string;
}

export async function getBlogPosts(portfolioId: string, publishedOnly = true) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { posts: [] as BlogPost[] };

  let query = admin.from('blog_posts').select('*').eq('portfolio_id', portfolioId);
  if (publishedOnly) query = query.eq('published', true);
  const { data } = await query.order('created_at', { ascending: false });
  return { posts: (data ?? []) as BlogPost[] };
}

export async function getBlogPost(portfolioId: string, slug: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { post: null as BlogPost | null };

  const { data } = await admin
    .from('blog_posts')
    .select('*')
    .eq('portfolio_id', portfolioId)
    .eq('slug', slug)
    .maybeSingle();
  return { post: (data ?? null) as BlogPost | null };
}

export async function upsertBlogPost(
  portfolioId: string,
  values: Partial<BlogPost> & { slug?: string },
) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  // ownership check
  const { data: portfolio } = await admin
    .from('portfolios')
    .select('id')
    .eq('id', portfolioId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!portfolio) return { error: 'Forbidden', status: 403 as const };

  const payload: Record<string, unknown> = { portfolio_id: portfolioId, ...values };
  if (payload.id) {
    const { data, error } = await admin
      .from('blog_posts')
      .update(payload)
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) return { error: error.message, status: 400 as const };
    return { post: data as BlogPost };
  }

  const { data, error } = await admin
    .from('blog_posts')
    .insert(payload)
    .select('*')
    .single();
  if (error) return { error: error.message, status: 400 as const };
  return { post: data as BlogPost };
}

export async function deleteBlogPost(id: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { data: post } = await admin
    .from('blog_posts')
    .select('portfolio_id')
    .eq('id', id)
    .maybeSingle();
  if (!post) return { error: 'Not found', status: 404 as const };

  const { data: portfolio } = await admin
    .from('portfolios')
    .select('user_id')
    .eq('id', (post as { portfolio_id: string }).portfolio_id)
    .maybeSingle();
  if (!portfolio || (portfolio as { user_id: string }).user_id !== user.id) {
    return { error: 'Forbidden', status: 403 as const };
  }

  await admin.from('blog_posts').delete().eq('id', id);
  return { ok: true };
}

export async function getTestimonials(portfolioId: string, publishedOnly = true) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { testimonials: [] as Testimonial[] };

  let query = admin.from('testimonials').select('*').eq('portfolio_id', portfolioId);
  if (publishedOnly) query = query.eq('is_published', true);
  const { data } = await query.order('created_at', { ascending: false });
  return { testimonials: (data ?? []) as Testimonial[] };
}

export async function upsertTestimonial(portfolioId: string, values: Partial<Testimonial>) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { data: portfolio } = await admin
    .from('portfolios')
    .select('id')
    .eq('id', portfolioId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!portfolio) return { error: 'Forbidden', status: 403 as const };

  const payload: Record<string, unknown> = { portfolio_id: portfolioId, ...values };
  if (payload.id) {
    const { data, error } = await admin
      .from('testimonials')
      .update(payload)
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) return { error: error.message, status: 400 as const };
    return { testimonial: data as Testimonial };
  }

  const { data, error } = await admin
    .from('testimonials')
    .insert(payload)
    .select('*')
    .single();
  if (error) return { error: error.message, status: 400 as const };
  return { testimonial: data as Testimonial };
}

export async function deleteTestimonial(id: string) {
  const { user } = await getServerUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const admin = createSupabaseAdminClient();
  if (!admin) return { error: 'Server not configured', status: 500 as const };

  const { data: t } = await admin.from('testimonials').select('portfolio_id').eq('id', id).maybeSingle();
  if (!t) return { error: 'Not found', status: 404 as const };

  const { data: portfolio } = await admin
    .from('portfolios')
    .select('user_id')
    .eq('id', (t as { portfolio_id: string }).portfolio_id)
    .maybeSingle();
  if (!portfolio || (portfolio as { user_id: string }).user_id !== user.id) {
    return { error: 'Forbidden', status: 403 as const };
  }

  await admin.from('testimonials').delete().eq('id', id);
  return { ok: true };
}
