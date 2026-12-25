'use client';

import * as React from 'react';
import { Clock, Lock, Unlock } from 'lucide-react';
import { CashierShift } from '@ai-coo/shared-types';
import { Modal } from '../../../../components/ui/Modal';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Label } from '../../../../components/ui/Label';
import { cn, formatCurrency, formatDateTimeIndonesian } from '../../../../lib/utils';
import { closeShiftAction, openShiftAction } from '../../../actions/shifts';
import { toast } from 'sonner';

interface ShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentShift: CashierShift | null;
  onShiftUpdated: (shift: CashierShift | null) => void;
}

export function ShiftModal({
  isOpen,
  onClose,
  currentShift,
  onShiftUpdated,
}: ShiftModalProps) {
  const [openingFloat, setOpeningFloat] = React.useState('200000');
  const [actualCash, setActualCash] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setOpeningFloat('200000');
      setActualCash(
        currentShift?.expectedCash !== undefined && currentShift?.expectedCash !== null
          ? String(currentShift.expectedCash)
          : '',
      );
      setNotes('');
    }
  }, [isOpen, currentShift]);

  const expectedCash = currentShift?.expectedCash ?? currentShift?.openingFloat ?? 0;
  const actualNumeric = Number(actualCash) || 0;
  const discrepancy = actualNumeric - expectedCash;

  async function handleOpenShift(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(openingFloat);
    if (!Number.isFinite(numeric) || numeric < 0) {
      toast.error('Modal awal harus angka >= 0.');
      return;
    }

    setLoading(true);
    const res = await openShiftAction(numeric, notes.trim() || undefined);
    setLoading(false);

    if (res.success && res.shift) {
      toast.success('Shift kasir berhasil dibuka.');
      onShiftUpdated(res.shift);
      onClose();
    } else {
      toast.error(res.error || 'Gagal membuka shift kasir.');
    }
  }

  async function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (actualCash.trim() === '' || !Number.isFinite(Number(actualCash)) || Number(actualCash) < 0) {
      toast.error('Masukkan jumlah uang fisik di laci.');
      return;
    }

    setLoading(true);
    const res = await closeShiftAction(Number(actualCash), notes.trim() || undefined);
    setLoading(false);

    if (res.success) {
      toast.success('Shift kasir berhasil ditutup dan Z-Report disimpan.');
      onShiftUpdated(null);
      onClose();
    } else {
      toast.error(res.error || 'Gagal menutup shift kasir.');
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={currentShift ? 'Tutup Shift Kasir (Z-Report)' : 'Buka Shift Kasir Baru'}
      description={
        currentShift
          ? `Dibuka sejak ${formatDateTimeIndonesian(currentShift.openedAt)}`
          : 'Catat modal uang pecahan di laci sebelum mulai bertransaksi.'
      }
    >
      {!currentShift ? (
        <form onSubmit={handleOpenShift} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="shift-float" required>
              Modal Awal Laci Kasir (Rp)
            </Label>
            <Input
              id="shift-float"
              type="number"
              min={0}
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
              className="font-mono font-bold"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shift-open-notes">Catatan Shift (Opsional)</Label>
            <Input
              id="shift-open-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Shift Pagi 08:00 - 16:00"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Buka Shift</span>
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleCloseShift} className="space-y-4">
          <div className="rounded-xl border border-line bg-elevated p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-ink pb-1.5 border-b border-line">
              <Clock className="h-4 w-4 text-accent-text" aria-hidden="true" />
              <span>Ringkasan Kas Sistem</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Modal Awal Laci</span>
              <span className="font-mono tabular-nums">{formatCurrency(currentShift.openingFloat)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Pemasukan Tunai (POS + Cicilan Kasbon)</span>
              <span className="font-mono tabular-nums text-success">
                +{formatCurrency(currentShift.systemCashSales ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Pengeluaran Kas Shift</span>
              <span className="font-mono tabular-nums text-danger">
                -{formatCurrency(currentShift.cashExpenseTotal ?? 0)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-sm text-ink pt-2 border-t border-line">
              <span>Ekspektasi Tunai di Laci</span>
              <span className="font-mono tabular-nums text-accent-text">
                {formatCurrency(expectedCash)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-[11px] text-ink-muted">
              <div>
                <p>QRIS</p>
                <p className="font-mono font-semibold text-ink tabular-nums">
                  {formatCurrency(currentShift.qrisTotal ?? 0)}
                </p>
              </div>
              <div>
                <p>Transfer</p>
                <p className="font-mono font-semibold text-ink tabular-nums">
                  {formatCurrency(currentShift.transferTotal ?? 0)}
                </p>
              </div>
              <div>
                <p>Kasbon Baru</p>
                <p className="font-mono font-semibold text-ink tabular-nums">
                  {formatCurrency(currentShift.kasbonTotal ?? 0)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="actual-cash" required>
              Total Uang Fisik di Laci Sekarang (Rp)
            </Label>
            <Input
              id="actual-cash"
              type="number"
              min={0}
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              className="font-mono font-bold text-base"
              required
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-3 text-xs">
            <span className="font-semibold text-ink-secondary">Selisih (Fisik - Sistem)</span>
            <span
              className={cn(
                'font-mono text-sm font-extrabold tabular-nums',
                discrepancy === 0 ? 'text-success' : discrepancy < 0 ? 'text-danger' : 'text-accent-text',
              )}
            >
              {discrepancy > 0 ? '+' : ''}
              {formatCurrency(discrepancy)}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shift-close-notes">Catatan Tutup Shift (Opsional)</Label>
            <Input
              id="shift-close-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Selisih karena kembalian receh"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Tutup Shift &amp; Simpan</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
