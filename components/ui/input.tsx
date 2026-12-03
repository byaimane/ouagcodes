import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type = 'text', ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'appearance-none block w-full rounded border border-border px-3 py-2 leading-tight focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-t disabled:opacity-50 bg-gray-900/50 text-gray-100 placeholder-gray-400/50 transition-colors sm:text-sm',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export { Input };