import * as React from 'react';
import { cn } from '@/lib/utils';

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn('appearance-none rounded border border-border bg-gray-900/50 py-2 px-3 text-gray-100 placeholder-gray-400/50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors disabled:opacity-50 sm:text-sm', className)}
    {...props}
  />
));
Select.displayName = 'Select';

const SelectTrigger = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(({ className, ...props }, ref) => (
  <span ref={ref} className={cn('flex items-center justify-between', className)} {...props} />
));
SelectTrigger.displayName = 'SelectTrigger';

const SelectValue = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(({ className, ...props }, ref) => (
  <span ref={ref} className={cn('select-value', className)} {...props} />
));
SelectValue.displayName = 'SelectValue';

const SelectContent = React.forwardRef<HTMLDivElement, React.SelectMenuProps<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cn('absolute z-50 rounded border bg-gray-900/80 max-h-64 overflow-y-auto w-56 text-gray-100 shadow-lg py-1 divide-y divide-border-border divide-gray-900/50 select-item', className)} {...props}>
    {children}
  </div>
));
SelectContent.displayName = 'SelectContent';

const SelectItem = React.forwardRef<HTMLOptionElement, React.HTMLAttributes<HTMLOptionElement>>(({ className, value, children, ...props }, ref) => (
  <option
    ref={ref}
    value={value}
    className={cn('select-item block rounded hover:bg-gray-900/50 px-2 py-1 cursor-pointer text-gray-100 transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40', className)}
    {...props}
  >
    {children}
  </option>
));
SelectItem.displayName = 'SelectItem';

export { Select, SelectTrigger, SelectValue, SelectContent, SelectItem };