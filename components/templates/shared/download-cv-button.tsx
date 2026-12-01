'use client';

import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Download ATS-Friendly Technical CV (PDF) — free for everyone. */
export function DownloadCvButton({ cvUrl, className }: { cvUrl: string; isPro?: boolean; className?: string }) {
  return (
    <Button asChild className={className}>
      <a href={cvUrl} download aria-label="Download ATS-Friendly Technical CV (PDF)">
        <Download className="h-4 w-4" />
        Download ATS-Friendly Technical CV (PDF)
      </a>
    </Button>
  );
}
