import * as React from 'react';
import { cn } from '../../lib/utils';

interface BrandLogoProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  badgeText?: string;
}

export function BrandLogo({
  size = 'md',
  showText = true,
  badgeText = 'UMKM',
  className,
  ...props
}: BrandLogoProps) {
  const gradientId = React.useId();

  const sizeMap = {
    sm: { icon: 'w-7 h-7', text: 'text-sm', badge: 'text-[10px] px-1.5 py-0.5' },
    md: { icon: 'w-9 h-9', text: 'text-base', badge: 'text-[10px] px-1.5 py-0.5' },
    lg: { icon: 'w-11 h-11', text: 'text-xl', badge: 'text-[11px] px-2 py-0.5' },
    xl: { icon: 'w-14 h-14', text: 'text-2xl', badge: 'text-xs px-2.5 py-0.5' },
  };

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)} {...props}>
      <div
        className={cn(
          'relative shrink-0 rounded-xl overflow-hidden border border-line',
          sizeMap[size].icon,
        )}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
          className="w-full h-full"
        >
          <rect width="48" height="48" rx="11" fill="#111622" />
          <path
            d="M12 34L19 16H23L30 34H25.8L24.4 30H17.6L16.2 34H12ZM18.8 26.6H23.2L21 20.1L18.8 26.6Z"
            fill="#F4F5F7"
          />
          <rect x="32" y="16" width="4.5" height="18" rx="2.25" fill={`url(#${gradientId})`} />
          <circle cx="34.25" cy="12" r="2.25" fill="#F59E0B" />
          <defs>
            <linearGradient
              id={gradientId}
              x1="34.25"
              y1="16"
              x2="34.25"
              y2="34"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#FBBF24" />
              <stop offset="1" stopColor="#D97706" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {showText && (
        <div className="flex items-center gap-2">
          <span
            className={cn('font-extrabold tracking-tight text-ink', sizeMap[size].text)}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            AI <span className="text-accent-text">COO</span>
          </span>
          {badgeText && (
            <span
              className={cn(
                'rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-accent-text font-bold uppercase tracking-wider',
                sizeMap[size].badge,
              )}
            >
              {badgeText}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
