import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'default'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'glass';

export type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

export function buttonVariants({
  variant = 'primary',
  size = 'default',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  const activeVariant =
    variant === 'default' ? 'primary' : variant === 'glass' ? 'secondary' : variant;

  const variants: Record<string, string> = {
    primary:
      'bg-accent text-accent-fg font-bold hover:bg-accent-hover enabled:active:scale-[0.98] shadow-sm',
    secondary:
      'bg-elevated text-ink font-semibold hover:bg-surface border border-line-control enabled:active:scale-[0.98]',
    outline:
      'border border-line-control bg-transparent text-ink hover:bg-elevated enabled:active:scale-[0.98]',
    ghost:
      'bg-transparent text-ink-secondary hover:bg-elevated hover:text-ink enabled:active:scale-[0.98]',
    danger:
      'bg-[var(--status-danger-soft)] text-danger border border-[var(--status-danger-border)] hover:opacity-90 font-semibold enabled:active:scale-[0.98]',
  };

  const sizes: Record<ButtonSize, string> = {
    default: 'min-h-[44px] h-11 px-4 py-2 rounded-xl text-sm font-semibold',
    sm: 'min-h-[44px] sm:min-h-[36px] sm:h-9 px-3.5 rounded-lg text-xs font-semibold',
    lg: 'min-h-[48px] h-12 px-6 rounded-xl text-base font-bold',
    icon: 'h-11 w-11 min-h-[44px] min-w-[44px] rounded-xl p-0',
  };

  return cn(
    'inline-flex items-center justify-center gap-2 select-none transition-colors duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    variants[activeVariant] || variants.primary,
    sizes[size],
    className,
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'default',
      loading = false,
      disabled,
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={buttonVariants({ variant, size, className })}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>{children}</span>
          </>
        ) : (
          children
        )}
      </button>
    );
  },
);
Button.displayName = 'Button';

export { Button };
