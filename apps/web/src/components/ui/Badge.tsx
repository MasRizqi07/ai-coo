import * as React from 'react';
import { Crown, Star } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'success'
    | 'warning'
    | 'destructive'
    | 'info'
    | 'vip'
    | 'loyal'
    | 'outline';
  dot?: boolean;
}

function Badge({ className, variant = 'default', dot = false, children, ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'border-line bg-elevated text-ink-secondary',
    success:
      'border-[var(--status-success-border)] bg-[var(--status-success-soft)] text-success',
    warning: 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-accent-text',
    destructive:
      'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-danger',
    info: 'border-[var(--status-info-border)] bg-[var(--status-info-soft)] text-[var(--status-info)]',
    vip: 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-accent-text font-bold',
    loyal:
      'border-[var(--status-info-border)] bg-[var(--status-info-soft)] text-[var(--status-info)] font-bold',
    outline: 'border-line-control bg-transparent text-ink-secondary',
  };

  const dotColors: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-ink-muted',
    success: 'bg-success',
    warning: 'bg-accent',
    destructive: 'bg-danger',
    info: 'bg-[var(--status-info)]',
    vip: 'bg-accent',
    loyal: 'bg-[var(--status-info)]',
    outline: 'bg-ink-muted',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold select-none',
        variants[variant] || variants.default,
        className,
      )}
      {...props}
    >
      {variant === 'vip' && <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {variant === 'loyal' && <Star className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {dot && (
        <span
          className={cn('inline-flex h-1.5 w-1.5 shrink-0 rounded-full', dotColors[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export { Badge };
