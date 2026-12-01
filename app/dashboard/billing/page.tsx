import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerUser } from '@/lib/supabase/server';
import { DomainManager } from '@/components/domain-manager';
import type { Portfolio } from '@/types/portfolio';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const { supabase, user } = await getServerUser();
  if (!user) redirect('/');

  const { data: portfolio } = await supabase.from('portfolios').select('*').eq('user_id', user.id).maybeSingle();
  const p = portfolio as Portfolio | null;

  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Domains & Settings</h1>
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">← Studio</Link>
      </div>

      <section className="mb-8 rounded-lg border border-green-600/40 bg-green-600/5 p-4">
        <h2 className="text-lg font-semibold text-green-700">Everything is free 🎉</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          All themes, custom domains, PDF resume exports, and unlimited sync are unlocked for every account — no
          subscription, no card.
        </p>
      </section>

      <section className="mb-8">
        <DomainManager
          initialDomain={p?.custom_domain ?? null}
          verified={p?.custom_domain_verified ?? false}
          verificationToken={p?.custom_domain_verification_token ?? null}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Portfolio</h2>
        <div className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
          Your public URL: <code className="rounded bg-muted px-1.5 py-0.5">ouag.codes/{p?.subdomain ?? '…'}</code>
          {p?.custom_domain_verified && p.custom_domain ? (
            <> · custom domain <code className="rounded bg-muted px-1.5 py-0.5">https://{p.custom_domain}</code></>
          ) : null}
        </div>
      </section>
    </main>
  );
}
