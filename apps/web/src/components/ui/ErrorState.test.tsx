import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorState } from './ErrorState';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

describe('ErrorState', () => {
  it('renders an alert region and invokes onRetry when clicked', () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Server sibuk" message="Koneksi gagal" onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Server sibuk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Coba Lagi/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
