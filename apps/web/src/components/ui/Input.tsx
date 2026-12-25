import * as React from 'react';
import { cn } from '../../lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  helperText?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, helperText, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const feedbackId = `${inputId}-feedback`;

    return (
      <div className="w-full space-y-1.5">
        <input
          id={inputId}
          type={type}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error || helperText ? feedbackId : undefined}
          className={cn(
            'flex h-11 min-h-[44px] w-full rounded-xl border bg-elevated px-3.5 py-2 text-sm text-ink',
            'file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-ink-muted',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-accent',
            'disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
            error
              ? 'border-danger focus-visible:ring-danger'
              : 'border-line-control hover:border-ink-muted',
            className,
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p id={feedbackId} role="alert" className="text-xs text-danger font-medium">
            {error}
          </p>
        )}
        {!error && helperText && (
          <p id={feedbackId} className="text-xs text-ink-muted">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = 'Input';

export { Input };
