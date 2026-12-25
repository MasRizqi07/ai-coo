import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PaymentModal } from './PaymentModal';

describe('PaymentModal (POS Checkout & Kasbon Guard)', () => {
  it('blocks KASBON submission when no CRM customer is selected', () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <PaymentModal
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={50000}
        hasSelectedCustomer={false}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByText('Kasbon'));
    expect(screen.getByText('Wajib Pilih Pelanggan CRM untuk Kasbon')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Konfirmasi & Cetak Struk/i });
    expect(submitBtn).toBeDisabled();
  });

  it('submits KASBON with paidAmount 0 when CRM customer is selected', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <PaymentModal
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={50000}
        hasSelectedCustomer={true}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByText('Kasbon'));
    const submitBtn = screen.getByRole('button', { name: /Konfirmasi & Cetak Struk/i });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethod: 'KASBON',
        paidAmount: 0,
        changeAmount: 0,
      }),
    );
  });
});
