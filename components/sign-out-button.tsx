'use client';

import { LogOut } from 'lucide-react';
import { signOut } from '@/lib/auth';
import { Button } from '@/components/ui/button';

export function SignOutButton() {
  return (
    <Button variant="ghost" size="sm" onClick={async () => { await signOut(); window.location.href = '/'; }}>
      <LogOut className="h-4 w-4" /> Sign out
    </Button>
  );
}
