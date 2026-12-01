import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, CreditCard, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PricingTable } from '@/components/landing/pricing-table';
import {
  getActiveOffers,
  getActivePaymentMethods,
  formatPrice,
  billingPeriodSuffix,
  type Offer,
  type PaymentMethod,
} from '@/lib/commerce';
import { paypalBuyNowUrl, paypalBusinessFrom, paypalSandbox, paypalHostedButtonId } from '@/lib/paypal';
import { APP_URL } from '@/lib/env';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'OUAGcodes pricing — completely free, plus any offers published here.',
  alternates: { canonical: '/pricing' },
};

function PayPalPayButton({ offer, pm }: { offer: Offer; pm: PaymentMethod }) {
  const business = paypalBusinessFrom(pm.details);
  if (!business || offer.price_cents <= 0) return null;
  const url = paypalBuyNowUrl({
    business,
    amountCents: offer.price_cents,
    currency: offer.currency,
    itemName: `OUAGcodes — ${offer.title}`,
    itemNumber: offer.id,
    sandbox: paypalSandbox(pm.details),
    hostedButtonId: paypalHostedButtonId(pm.details) ?? undefined,
    returnUrl: `${APP_URL}/pricing`,
    cancelUrl: `${APP_URL}/pricing`,
  });
  return (
    <Button asChild className="w-full bg-[#003087] hover:bg-[#00206b] text-white">
      <a href={url} target="_blank" rel="noopener noreferrer">
        <CreditCard className="h-4 w-4" /> Pay with PayPal
      </a>
    </Button>
  );
}

export default async function PricingPage() {
  const [offers, paymentMethods] = await Promise.all([getActiveOffers(), getActivePaymentMethods()]);
  const paypal = paymentMethods.find((m) => m.kind === 'paypal' && paypalBusinessFrom(m.details));

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Pricing</h1>
        <p className="mt-2 text-muted-foreground">
          OUAGcodes is <strong>completely free</strong>. Any offers below are optional extras.
        </p>
        <nav className="mt-4 flex justify-center gap-4 text-sm">
          <Link href="/" className="text-muted-foreground hover:text-foreground">← Home</Link>
          <Link href="/dashboard" className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">Claim your portfolio</Link>
        </nav>
      </header>

      {offers.length === 0 ? (
        <PricingTable />
      ) : (
        <>
          {/* free core stays available */}
          <div className="mx-auto mb-10 max-w-xl rounded-lg border border-green-600/40 bg-green-600/5 p-4 text-center text-sm">
            <ShieldCheck className="mr-1 inline h-4 w-4 text-green-600" />
            The full OUAGcodes core (portfolio, sync, board, directory, PDF) is free for everyone — no card required.
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {offers.map((o) => (
              <Card key={o.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{o.title}</CardTitle>
                    <Badge variant="outline">{o.billing_period.replace('_', ' ')}</Badge>
                  </div>
                  <CardDescription>{o.description}</CardDescription>
                  <div className="text-3xl font-bold">
                    {formatPrice(o.price_cents, o.currency)}
                    <span className="text-sm font-normal text-muted-foreground">{billingPeriodSuffix(o.billing_period)}</span>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col space-y-4">
                  <ul className="flex-1 space-y-2 text-sm">
                    {(o.features ?? []).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> {f}
                      </li>
                    ))}
                  </ul>
                  {paypal && <PayPalPayButton offer={o} pm={paypal} />}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* accepted payment methods */}
      {paymentMethods.length > 0 && (
        <section className="mx-auto mt-14 max-w-3xl">
          <h2 className="mb-4 flex items-center justify-center gap-2 text-xl font-semibold">
            <CreditCard className="h-5 w-5" /> Payment methods
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {paymentMethods.map((pm) => (
              <div key={pm.id} className="rounded-lg border border-border bg-card p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{pm.label}</span>
                  <Badge variant="secondary">{pm.kind}</Badge>
                </div>
                {pm.instructions && <p className="mt-1 text-muted-foreground">{pm.instructions}</p>}
                {pm.payment_url && (
                  <a href={pm.payment_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-primary underline">
                    Open payment link ↗
                  </a>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            PayPal sends payment to the seller&apos;s PayPal account. Payments aren&apos;t automatically verified in-app yet.
          </p>
        </section>
      )}

      <footer className="mt-14 border-t border-border py-8 text-center text-xs text-muted-foreground">
        OUAGcodes · <a href="/" className="underline">ouag.codes</a>
      </footer>
    </main>
  );
}
