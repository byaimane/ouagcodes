import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getServerUser } from '@/lib/supabase/server';
import { cacheDelete } from '@/lib/cache';
import { canonicalDomainFor } from '@/lib/portfolio';
import type { Portfolio, Profile, ThemeId } from '@/types/portfolio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const socialSchema = z.record(z.string(), z.string().max(500).optional()).default({});

const workSchema = z
  .object({
    id: z.string(),
    role: z.string().max(200).default(''),
    company: z.string().max(200).default(''),
    location: z.string().max(200).optional(),
    start_date: z.string().max(20).optional(),
    end_date: z.string().max(20).nullable().optional(),
    current: z.boolean().optional(),
    description: z.string().max(4000).optional(),
    highlights: z.array(z.string().max(500)).max(20).optional(),
    url: z.string().max(500).optional(),
  })
  .array()
  .max(50)
  .default([]);

const patchSchema = z.object({
  profile: z
    .object({
      full_name: z.string().max(200).nullable().optional(),
      headline: z.string().max(200).nullable().optional(),
      bio: z.string().max(4000).nullable().optional(),
      location: z.string().max(200).nullable().optional(),
      avatar_url: z.string().url().max(500).nullable().optional(),
    })
    .optional(),
  portfolio: z
    .object({
      theme_id: z.enum(['minimal-dark', 'terminal-hacker', 'bento-grid', 'editorial-light']).optional(),
      accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      is_published: z.boolean().optional(),
      social_links: socialSchema.optional(),
      work_experience: workSchema.optional(),
      skills: z.array(z.string().max(60)).max(60).optional(),
    })
    .optional(),
});

export async function GET() {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [{ data: profile }, { data: portfolio }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle(),
  ]);
  return NextResponse.json({ profile, portfolio });
}

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getServerUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { profile: profilePatch, portfolio: portfolioPatch } = parsed.data;

  const { data: current } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  if (!current) return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
  const p = current as Portfolio;

  // ---- profile update ----
  if (profilePatch && Object.keys(profilePatch).length) {
    const { error } = await supabase.from('profiles').update(profilePatch).eq('id', user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // ---- portfolio update ----
  if (portfolioPatch && Object.keys(portfolioPatch).length) {
    const { error } = await supabase.from('portfolios').update(portfolioPatch).eq('id', p.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await cacheDelete(`ouag:view:${p.subdomain}`);
  if (p.custom_domain) await cacheDelete(`ouag:view:${p.custom_domain}`);
  const domain = canonicalDomainFor(p);
  revalidatePath(`/site/${p.subdomain}`);
  revalidatePath(`/site/${domain}`);

  const [{ data: profileOut }, { data: portfolioOut }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('portfolios').select('*').eq('id', p.id).maybeSingle(),
  ]);
  return NextResponse.json({ ok: true, profile: profileOut, portfolio: portfolioOut });
}
