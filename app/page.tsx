import { Sparkles, Github, Gitlab, Zap, ShieldCheck, Globe, FileDown } from 'lucide-react';
import { SubdomainClaim } from '@/components/landing/subdomain-claim';
import { PricingTable } from '@/components/landing/pricing-table';
import { ThemeShowcase } from '@/components/landing/theme-showcase';
import { Button } from '@/components/ui/button';

// Marketing landing page at root domain (ouag.codes)
export default function LandingPage() {
  return (
    <main className="min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <a href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Sparkles className="h-4 w-4" /></span>
            OUAGcodes
          </a>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            <a href="/directory" className="text-muted-foreground hover:text-foreground">Directory</a>
            <a href="/board" className="text-muted-foreground hover:text-foreground">Board</a>
            <a href="#templates" className="text-muted-foreground hover:text-foreground">Templates</a>
            <a href="#pricing" className="text-muted-foreground hover:text-foreground">Pricing</a>
            <a href="/dashboard" className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">Dashboard</a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5" /> Automated portfolio + technical resume for developers
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
            Your code, <span className="text-primary">automatically</span> portfolio-ready.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
            Sign in with GitHub or GitLab. We import your repos, contribution graph, and language stats, then publish a
            modern, customizable portfolio at <code className="rounded bg-muted px-1.5 py-0.5 text-sm">ouag.codes/yourname</code> —
            and generate an ATS-friendly technical CV.
          </p>

          <div className="mt-10 flex justify-center">
            <SubdomainClaim />
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Github className="h-4 w-4" /> GitHub OAuth</span>
            <span className="flex items-center gap-1.5"><Gitlab className="h-4 w-4" /> GitLab OAuth</span>
            <span className="flex items-center gap-1.5"><Zap className="h-4 w-4" /> <code>read:user</code> + <code>public_repo</code></span>
            <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> RLS + encrypted tokens</span>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 sm:grid-cols-3">
          <Feature icon={Zap} title="Auto-sync engine" body="GitHub GraphQL + GitLab API, cached 1–6h in Upstash Redis, written through to PostgreSQL, ISR pages <100ms." />
          <Feature icon={Globe} title="Path-based portfolios" body="Instant ouag.codes/yourname (wildcard *.ouag.codes works too). Pro adds verified custom domains via CNAME + DNS TXT checks." />
          <Feature icon={FileDown} title="ATS-friendly PDF CV" body="One-click downloadable, single-column, selectable-text technical resume generated server-side." />
        </div>
      </section>

      {/* Themes */}
      <section id="templates" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-2xl font-bold">Theme showcase</h2>
        <p className="mt-1 text-sm text-muted-foreground">Responsive, animated, real stats. Switch live in the editor.</p>
        <div className="mt-6"><ThemeShowcase /></div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-2xl font-bold">Completely free</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every feature, every theme, every domain — $0.</p>
        <div className="mt-6"><PricingTable /></div>
      </section>

      {/* Directory */}
      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-5 py-16 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Public directory</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Browse every published portfolio and the projects &amp; repositories behind them — find developers, see
              their work, and get discovered.
            </p>
          </div>
          <Button asChild size="lg">
            <a href="/directory">Explore the directory</a>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        OUAGcodes · ouag.codes · built for developers & freelancers
      </footer>
    </main>
  );
}

function Feature({ icon: Icon, title, body }: { icon: typeof Zap; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <Icon className="h-6 w-6 text-primary" />
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

