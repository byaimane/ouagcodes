import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="text-muted-foreground">This portfolio or page doesn’t exist.</p>
      <Button asChild>
        <Link href="/">Back to OUAGcodes</Link>
      </Button>
    </main>
  );
}
