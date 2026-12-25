'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../lib/utils';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Gagal memuat data',
  message,
  onRetry,
  retryLabel = 'Coba Lagi',
  className,
}: ErrorStateProps) {
  const router = useRouter();
  const [retrying, setRetrying] = React.useState(false);

  const handleRetry = () => {
    setRetrying(true);
    if (onRetry) {
      onRetry();
    } else {
      router.refresh();
    }
    window.setTimeout(() => setRetrying(false), 600);
  };

  return (
    <div
      role="alert"
      className={cn(
        'mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-6 sm:p-8 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--status-danger-border)] bg-surface text-danger">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-base sm:text-lg font-bold text-ink">{title}</h2>
      <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">{message}</p>
      <Button
        variant="secondary"
        size="default"
        loading={retrying}
        onClick={handleRetry}
        className="mt-5"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {retryLabel}
      </Button>
    </div>
  );
}
