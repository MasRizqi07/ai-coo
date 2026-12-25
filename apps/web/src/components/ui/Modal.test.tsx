import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Modal } from './Modal';

function ControlledModalHarness({ onCloseSpy }: { onCloseSpy: () => void }) {
  const [value, setValue] = React.useState('');
  return (
    <Modal isOpen={true} onClose={() => onCloseSpy()} title="Input Terkontrol">
      <input
        aria-label="Alasan"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
    </Modal>
  );
}

describe('Modal accessibility & keyboard behavior', () => {
  it('renders dialog semantics with aria-labelledby and closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <Modal
        isOpen={true}
        onClose={onClose}
        title="Konfirmasi Stok"
        description="Periksa jumlah barang sebelum menyimpan."
      >
        <button type="button">Simpan</button>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby');
    expect(screen.getByText('Konfirmasi Stok')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('retains focus on controlled input across parent re-renders with inline onClose', () => {
    const onCloseSpy = vi.fn();
    render(<ControlledModalHarness onCloseSpy={onCloseSpy} />);

    const input = screen.getByLabelText('Alasan');
    input.focus();
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'Q' } });
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'QA test void' } });
    expect(document.activeElement).toBe(input);
    expect(input).toHaveValue('QA test void');
    expect(onCloseSpy).not.toHaveBeenCalled();
  });
});
