'use client';

import { ReactNode } from 'react';
import { Code2, Keyboard, Monitor, Shield, Layer, Settings, Shield as ShieldIcon, Book as BookIcon } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'link' | 'ghost' | 'danger' | 'code' | 'terminal';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  icon?: keyof typeof Code2;
  code?: string;
  keyboardShortcut?: string;
}

const primaryBlue = '#0ea5e9';
const primaryDark = '#0891b2';
const accentCyan = '#08cd9e';
const accentPink = '#f472b6';
const bgDark = '#0f172a';
const cardBg = '#1e293b';
const textPrimary = '#f1f5f9';
const textSecondary = '#94a3b8';

const variants = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  link: 'text-primary hover underline block',
  ghost: 'hover:bg-gray-100/50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  code: 'bg-gray-800 text-white hover:bg-gray-700 rounded-sm px-3 py-1 text-xs font-mono',
  terminal: 'bg-gray-900 text-white border border-gray-700 rounded-sm px-3 py-1 text-xs font-mono',
};

interface ButtonInnerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'link' | 'ghost' | 'danger' | 'code' | 'terminal';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  icon?: keyof typeof Code2;
  code?: string;
  keyboardShortcut?: string;
}

export function Button({
  variant = 'default',
  size = 'default',
  className,
  type = 'button',
  icon,
  code,
  keyboardShortcut,
  ...props
}: ButtonInnerProps) {
  const variantStyle = variants[variant as keyof typeof variants] || variants.default;
  const sizeStyle = size === 'sm' ? 'text-sm py-1.5' : size === 'lg' ? 'text-lg py-3' : '';
  const iconElement = icon ? <Code2 className="mr-2 h-4 w-4" /> : null;
  const codeElement = code ? <span className="text-xs font-mono bg-gray-800 rounded px-1 py-0.5 mr-1">{code}</code> : null;
  const shortcutElement = keyboardShortcut ? <span className="text-xs text-muted-foreground ml-2 opacity-70">⌘+${keyboardShortcut}</span> : null;

  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center rounded-md',
        variantStyle,
        sizeStyle,
        'transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
        className,
      ].filter(Boolean).join(' ')}
      {...props}
    >
      {iconElement}
      {codeElement}
      {shortcutElement}
      {children}
    </button>
  );
}

Button.displayName = 'Button';