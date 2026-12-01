// ============================================================================
// Multi-tenant domain + subdomain rules
// ============================================================================
import { CNAME_TARGET, ROOT_DOMAIN } from './env';

/** System subdomains that can never be claimed by a tenant. */
export const RESERVED_SUBDOMAINS = new Set<string>([
  // explicitly required
  'www', 'api', 'app', 'admin', 'docs', 'mail', 'blog',
  // operational / infra
  'root', 'system', 'internal', 'private', 'public', 'static', 'assets', 'cdn',
  'img', 'images', 'media', 'files', 'download', 'downloads', 'ftp', 'smtp',
  'ns1', 'ns2', 'mx', 'cname', 'verify', 'webhook', 'webhooks', 'oauth', 'sso',
  'auth', 'login', 'logout', 'signup', 'signin', 'account', 'accounts',
  'security', 'status', 'support', 'help', 'legal', 'privacy', 'terms',
  'billing', 'pay', 'payments', 'checkout', 'dev', 'staging', 'test', 'preview',
  'dashboard', 'console', 'manage', 'portal', 'home', 'me', 'id', 'rest',
  'graphql', 'rpc', 'site', 'portfolio', 'ouag', 'ouagcodes',
]);

/** System subdomains that serve the application itself (not tenant sites). */
export const SYSTEM_SUBDOMAINS = new Set<string>(['www', 'app', 'api', 'admin', 'docs', 'mail', 'blog', 'cname']);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * App routes on the root domain that must never be treated as a portfolio slug
 * (`ouag.codes/<name>` → `/site/<name>`).
 */
export const APP_PATH_ROUTES = new Set<string>([
  'admin',
  'dashboard',
  'directory',
  'board',
  'site',
  'portfolio',
  'auth',
  'api',
  'login',
  'signup',
  'pricing',
  'templates',
  'docs',
  'sitemap.xml',
  'robots.txt',
  'favicon.ico',
  'manifest.json',
  'manifest.webmanifest',
  'install',
  'install.ps1',
]);

/** True when `segment` can be a portfolio slug served at ouag.codes/<segment>. */
export function isPortfolioSlugPath(segment: string): boolean {
  const s = segment.trim().toLowerCase();
  if (!s || APP_PATH_ROUTES.has(s)) return false;
  return isValidSubdomain(s);
}

export function isReservedSubdomain(name: string): boolean {
  return RESERVED_SUBDOMAINS.has(name.trim().toLowerCase());
}

export function isValidSubdomain(name: string): boolean {
  const n = name.trim().toLowerCase();
  return n.length >= 1 && n.length <= 39 && SLUG_RE.test(n) && !isReservedSubdomain(n);
}

/** Lowercase, URL-safe slugify. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 39);
}

const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export function isValidCustomDomain(domain: string): boolean {
  const d = domain.trim().toLowerCase().replace(/\.$/, '');
  if (d.length < 4 || d.length > 253) return false;
  if (!DOMAIN_RE.test(d)) return false;
  // never let a tenant claim a subdomain of the platform itself
  if (d === ROOT_DOMAIN || d.endsWith(`.${ROOT_DOMAIN}`) || d === CNAME_TARGET || d.endsWith(`.${CNAME_TARGET}`)) {
    return false;
  }
  return true;
}

export { ROOT_DOMAIN, CNAME_TARGET };
