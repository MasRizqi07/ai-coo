'use client';

import * as React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme-provider';
import { cn } from '../../lib/utils';

export interface ThemeToggleProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  showLabel?: boolean;
}

export function ThemeToggle({ showLabel = false, className, ...props }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
      title={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
      className={cn(
        'inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink-secondary transition-colors hover:bg-elevated hover:text-ink',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        className,
      )}
      {...props}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-accent-text shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-accent-text shrink-0" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'Tema Terang' : 'Tema Gelap'}</span>}
    </button>
  );
}
