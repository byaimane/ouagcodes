import { NextResponse, type NextRequest } from 'next/server';
import { Redis } from '@upstash/redis';
import { updateSupabaseSession } from './lib/supabase/middleware';
import { isRedisConfigured, ROOT_DOMAIN, supabaseAnonKey, supabaseUrl } from './lib/env';
import { RESERVED_SUBDOMAINS, SYSTEM_SUBDOMAINS, isPortfolioSlugPath } from './lib/domains';

// ============================================================================
// OUAGcodes Multi-Tenant Middleware
//
//   root domain            ouag.codes / www.ouag.codes      -> app (marketing + dashboard)
//   reserved subdomains    app|api|admin|docs|...ouag.codes -> app (cannot be tenant)
//   wildcard subdomain     <sub>.ouag.codes                 -> rewrite /site/<sub>
//   verified custom domain johndoe.dev (CNAME -> cname.ouag.codes)
//                                                           -> rewrite /site/<domain>
//
//   /api, /_next, static assets are never rewritten.
// ============================================================================

const ASSET_RE = /\.(?:[a-z0-9]+)$/i; // any file with an extension
const SYSTEM_PATHS = ['/_next', '/api', '/static', '/favicon.ico', '/robots.txt', '/sitemap.xml', '/manifest.webmanifest'];

function isSystemPath(pathname: string): boolean {
  if (SYSTEM_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) return true;
  if (pathname.startsWith('/_next')) return true;
  if (ASSET_RE.test(pathname)) return true; // static assets
  return false;
}

// ---- custom-domain lookup (Redis cache + Supabase) -------------------------
const DOMAIN_CACHE_TTL = 60; // seconds

let redis: Redis | null = null;
function getRedis(): Redis | null {
  if (redis) return redis;
  if (!isRedisConfigured()) return null;
  redis = new Redis({ url: process.env.UPSTASH_REDIS_REST_URL!, token: process.env.UPSTASH_REDIS_REST_TOKEN! });
  return redis;
}

interface VerifiedDomain {
  subdomain: string;
}

async function lookupVerifiedCustomDomain(host: string): Promise<VerifiedDomain | null> {
  const cacheKey = `ouag:domain:${host}`;
  const r = getRedis();

  if (r) {
    try {
      const cached = await r.get<VerifiedDomain | null>(cacheKey);
      if (cached !== null && cached !== undefined) return cached ?? null;
    } catch {
      /* fall through */
    }
  }

  let result: VerifiedDomain | null = null;
  const url = supabaseUrl();
  const key = supabaseAnonKey();
  if (url && key && !url.includes('placeholder')) {
    try {
      const endpoint =
        `${url}/rest/v1/portfolios?select=subdomain` +
        `&custom_domain=eq.${encodeURIComponent(host)}` +
        `&custom_domain_verified=eq.true&is_published=eq.true&limit=1`;
      const res = await fetch(endpoint, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: 'no-store' });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ subdomain: string }>;
        if (rows.length && rows[0].subdomain) result = { subdomain: rows[0].subdomain };
      }
    } catch {
      /* treat as unverified */
    }
  }

  if (r) {
    try {
      await r.set(cacheKey, result, { ex: DOMAIN_CACHE_TTL });
    } catch {
      /* non-fatal */
    }
  }
  return result;
}

// ----------------------------------------------------------------------------
function isLocalhostHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1' || host.endsWith('.localhost');
}

function rootDomainHost(): string {
  return ROOT_DOMAIN;
}

function stripPort(host: string): string {
  // IPv6 [::1]:3000 safe-ish; simple port strip for typical hosts
  if (host.startsWith('[')) {
    const end = host.indexOf(']');
    return end === -1 ? host : host.slice(1, end);
  }
  return host.split(':')[0];
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const rawHost = request.headers.get('host') ?? request.headers.get('x-forwarded-host') ?? '';
  const host = stripPort(rawHost).toLowerCase().replace(/\.$/, '');

  // Never rewrite system paths; still refresh auth session.
  if (isSystemPath(pathname)) {
    return updateSupabaseSession(request, NextResponse.next());
  }

  const root = rootDomainHost();
  const isLocal = isLocalhostHost(host);

  // ---- determine tenancy --------------------------------------------------
  const rewriteTo = (target: string): NextResponse => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = search;
    return NextResponse.rewrite(url);
  };

  // ---- path-based tenants: ouag.codes/<name> -> /site/<name> --------------
  // Applies on the root domain and on bare localhost (dev).
  const pathRewrite = async (): Promise<NextResponse | null> => {
    const first = pathname.split('/').filter(Boolean)[0];
    if (!first) return null;
    if (!isPortfolioSlugPath(first)) return null; // app routes, reserved, assets
    const suffix = pathname === `/${first}` ? '' : pathname.slice(first.length + 1);
    return updateSupabaseSession(request, rewriteTo(`/site/${first}${suffix}`));
  };

  // localhost dev conveniences: root app on bare localhost; sub.*.localhost -> tenant
  if (isLocal) {
    const localSub = host.endsWith('.localhost') ? host.slice(0, -'.localhost'.length) : null;
    if (localSub && localSub !== 'www') {
      if (RESERVED_SUBDOMAINS.has(localSub) || SYSTEM_SUBDOMAINS.has(localSub)) {
        return updateSupabaseSession(request, NextResponse.next());
      }
      const suffix = pathname === '/' ? '' : pathname;
      return updateSupabaseSession(request, rewriteTo(`/site/${localSub}${suffix}`));
    }
    const byPath = await pathRewrite();
    if (byPath) return byPath;
    return updateSupabaseSession(request, NextResponse.next());
  }

  // root domain + www: ouag.codes/<name> serves the portfolio
  if (host === root || host === `www.${root}`) {
    const byPath = await pathRewrite();
    if (byPath) return byPath;
    return updateSupabaseSession(request, NextResponse.next());
  }

  // wildcard subdomain of root domain
  if (host.endsWith(`.${root}`)) {
    const sub = host.slice(0, host.length - root.length - 1);
    // single-label subdomains only; reserved/system can't be tenants
    if (sub.includes('.') || !sub) {
      return updateSupabaseSession(request, NextResponse.next());
    }
    if (RESERVED_SUBDOMAINS.has(sub) || SYSTEM_SUBDOMAINS.has(sub)) {
      // reserved system subdomains serve the app itself, never a tenant site
      return updateSupabaseSession(request, NextResponse.next());
    }
    const suffix = pathname === '/' ? '' : pathname;
    return updateSupabaseSession(request, rewriteTo(`/site/${sub}${suffix}`));
  }

  // custom domain (CNAME mapping) -> verified lookup -> /site/<domain>
  const verified = await lookupVerifiedCustomDomain(host);
  if (verified) {
    const suffix = pathname === '/' ? '' : pathname;
    // rewrite by the custom domain itself; renderer resolves it
    return updateSupabaseSession(request, rewriteTo(`/site/${host}${suffix}`));
  }

  // unknown host -> serve app (e.g. platform previews) without tenant rewrite
  return updateSupabaseSession(request, NextResponse.next());
}

export const config = {
  matcher: [
    // run on everything except Next internals + static assets
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|webmanifest|woff2?|ttf|otf|eot)$).*)',
  ],
};
