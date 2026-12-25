import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from '../theme-provider';
import { ThemeToggle } from './ThemeToggle';

describe('ThemeToggle & ThemeProvider', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, String(value));
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
      },
    });
    document.documentElement.dataset.theme = 'dark';
  });

  it('toggles between dark and light themes and persists preference', () => {
    render(
      <ThemeProvider>
        <ThemeToggle showLabel />
      </ThemeProvider>,
    );

    const button = screen.getByRole('button', { name: /Ganti ke tema terang/i });
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(button);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('ai-coo-theme')).toBe('light');

    const backToDark = screen.getByRole('button', { name: /Ganti ke tema gelap/i });
    fireEvent.click(backToDark);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('ai-coo-theme')).toBe('dark');
  });
});
