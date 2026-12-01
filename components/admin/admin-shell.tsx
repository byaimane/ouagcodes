import Link from 'next/link';
import { ShieldCheck, BadgeDollarSign, CreditCard, Users, Home } from 'lucide-react';

const NAV = [
  { href: '/admin', label: 'Overview', icon: Home },
  { href: '/admin/offers', label: 'Offers', icon: BadgeDollarSign },
  { href: '/admin/payment-methods', label: 'Payment methods', icon: CreditCard },
  { href: '/admin/users', label: 'Users', icon: Users },
];

/** Admin console frame. Pages gate access with requireAdmin() before rendering. */
export function AdminShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3">
          <Link href="/admin" className="flex items-center gap-2 font-bold">
            <ShieldCheck className="h-5 w-5 text-primary" /> Admin
          </Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-muted-foreground hover:text-foreground">
                {n.label}
              </Link>
            ))}
            <Link href="/dashboard" className="rounded-md border border-border px-3 py-1 text-muted-foreground hover:text-foreground">
              ← App
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <h1 className="mb-6 text-2xl font-bold">{title}</h1>
        {children}
      </main>
    </div>
  );
}

