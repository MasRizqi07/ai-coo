import * as React from 'react';
import Link from 'next/link';
import { LucideIcon, PackageOpen } from 'lucide-react';
import { Button, buttonVariants } from './Button';
import { cn } from '../../lib/utils';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  className?: string;
  children?: React.ReactNode;
}

export function EmptyState({
  icon: Icon = PackageOpen,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-7 sm:p-10 text-center rounded-2xl border border-dashed border-line-control bg-surface max-w-lg mx-auto',
        className,
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-accent-text mb-4">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>

      <h3 className="text-base sm:text-lg font-bold text-ink tracking-tight">{title}</h3>
      <p className="text-xs sm:text-sm text-ink-muted max-w-sm mt-1.5 mb-5 leading-relaxed">
        {description}
      </p>

      {actionLabel &&
        (actionHref ? (
          <Link href={actionHref} className={buttonVariants({ variant: 'primary' })}>
            {actionLabel}
          </Link>
        ) : (
          <Button variant="primary" size="default" onClick={onAction}>
            {actionLabel}
          </Button>
        ))}

      {children}
    </div>
  );
}
