import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#6366f1',
};

export const metadata: Metadata = {
  title: { default: 'OUAGcodes — Automated Developer Portfolio & Technical Resume', template: '%s · OUAGcodes' },
  description:
    'Sign in with GitHub or GitLab, import repos, contribution graphs and language stats, and publish a modern portfolio on your own path on ouag.codes. Discussion board, public directory, ATS-friendly PDF resume — completely free.',
  applicationName: 'OUAGcodes',
  keywords: ['developer portfolio', 'technical resume', 'GitHub', 'GitLab', 'ouag.codes'],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">{children}</body>
    </html>
  );
}
