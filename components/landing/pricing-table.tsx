import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const FEATURES = [
  'ouag.codes/yourname portfolio URL',
  'GitHub + GitLab import (auto + daily sync)',
  'Contribution graph + language stats',
  'All 4 themes: Bento Grid, Minimal Dark, Terminal Hacker, Editorial Light',
  'Reorder & feature your repos',
  'Work experience + custom links',
  'Custom domains (CNAME + TXT verify)',
  'ATS-friendly PDF resume export',
  'Listed in the public directory',
];

/** OUAGcodes is completely free — single plan, $0. */
export function PricingTable() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="border-green-600/50 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Free forever</CardTitle>
            <Badge className="bg-green-600">100% Free</Badge>
          </div>
          <div className="text-3xl font-bold">
            $0<span className="text-sm font-normal text-muted-foreground">/mo</span>
          </div>
          <p className="text-sm text-muted-foreground">No credit card, no Pro tier, no locked features.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-2 text-sm">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-green-600" /> {f}
              </li>
            ))}
          </ul>
          <Button className="w-full" asChild>
            <a href="/dashboard">Claim your portfolio</a>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What it costs us</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            OUAGcodes is an open portfolio builder: sign in with GitHub/GitLab, import your public work, and publish it
            instantly.
          </p>
          <p>
            Provider data is cached (1–6h) and pages are served via ISR, so browsing stays fast and free for everyone.
          </p>
          <Button variant="outline" className="w-full" asChild>
            <a href="/directory">Browse the directory</a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
