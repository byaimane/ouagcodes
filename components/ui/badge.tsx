import * as React from 'react';
import { cn } from '@/lib/utils';

const Badge = React.forwardRef<HTMLSpanElement, React.SpanHTMLAttributes<HTMLSpanElement>>(({ className, variant = 'default', ...props }, ref) => {
  const variants = {
    default: 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
    secondary: 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-muted-foreground',
    destructive: 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-destructive',
    ghost: 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-gray-300',
    outline: 'inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs font-medium',
    code: 'inline-flex items-center rounded-md bg-gray-800 text-white text-xs font-mono',
    terminal: 'inline-flex items-center rounded-full bg-gray-900 border border-gray-700 px-2.5 py-0.5 text-xs font-mono text-gray-300',
  };
  const variantStyle = variants[variant as keyof typeof variants] || variants.default;
  return (
    <span
      ref={ref}
      className={cn(variantStyle, className)}
      {...props}
    >
  </span>
});
Badge.displayName = 'Badge';
export { Badge };