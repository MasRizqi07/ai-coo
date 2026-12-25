'use client';

import * as React from 'react';
import { Modal } from '../../../../components/ui/Modal';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { formatCurrency, formatDateTimeIndonesian } from '../../../../lib/utils';
import {
  closeShiftAction,
  getCurrentShiftAction,
  openShiftAction,
} from '../../../actions/shifts';
import { CashierShift } from '@ai-coo/shared-types';
import { Wallet, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

interface ShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShiftModal({ isOpen, onClose }: ShiftModalProps) {
  const [activeShift, setActiveShift] = React.useState<CashierShift | null>(null);
  const [fetching, setFetching] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [initialFloat, setInitialFloat] = React.useState<string>('100000');
  const [physicalCashInput, setPhysicalCashInput] = React.useState<string>('');
  const [notes, setNotes] = React.useState<string>('');

  React.useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function loadShift() {
      setFetching(true);
      const res = await getCurrentShiftAction();
      if (!cancelled) {
        if (res.success) {
          setActiveShift(res.shift);
          setPhysicalCashInput('');
          setNotes('');
        } else if (res.error) {
          toast.error(res.error);
        }
        setFetching(false);
      }
    }

    void loadShift();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const floatAmount = activeShift ? activeShift.openingFloat : parseFloat(initialFloat) || 0;
  const systemCashSales = activeShift?.systemCashSales ?? 0;
  const expectedTotalCash = activeShift?.expectedCash ?? floatAmount + systemCashSales;
  const physicalCash = parseFloat(physicalCashInput) || 0;
  const discrepancy = physicalCash - expectedTotalCash;

  async function handleStartShift(e: React.FormEvent) {
    e.preventDefault();
    if (floatAmount < 0) return;

    setSubmitting(true);
    const res = await openShiftAction(floatAmount, notes || undefined);
    if (res.success && res.shift) {
      setActiveShift(res.shift);
      toast.success('Shift kasir berhasil dibuka dan dicatat ke database.');
      onClose();
    } else {
      toast.error(res.error || 'Gagal membuka shift kasir');
    }
    setSubmitting(false);
  }

  async function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (physicalCashInput === '') return;

    setSubmitting(true);
    const res = await closeShiftAction(physicalCash, notes || undefined);
    if (res.success) {
      setActiveShift(null);
      toast.success('Z-Report shift kasir berhasil disimpan permanen ke database.');
      onClose();
    } else {
      toast.error(res.error || 'Gagal menutup shift kasir');
    }
    setSubmitting(false);
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activeShift ? 'Tutup Shift Kasir (Z-Report)' : 'Buka Shift Kasir Baru'}
      description={
        activeShift
          ? 'Hitung uang fisik di laci kasir dan bandingkan dengan penjualan tunai aktual pada shift ini.'
          : 'Catat modal tunai awal di laci kasir untuk memulai pencatatan Z-Report shift.'
      }
      maxWidth="md"
    >
      {fetching ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Memuat status shift kasir dari server...
        </div>
      ) : !activeShift ? (
        <form onSubmit={handleStartShift} className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Modal Awal di Laci (Cash Float)</p>
                <p className="text-[11px] text-slate-400">
                  Uang pecahan kecil untuk uang kembalian pelanggan
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <Input
                type="number"
                min={0}
                value={initialFloat}
                onChange={(e) => setInitialFloat(e.target.value)}
                placeholder="100000"
                className="text-base font-bold text-amber-400"
                required
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {[50000, 100000, 200000, 500000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setInitialFloat(preset.toString())}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 text-[11px] font-mono text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    {formatCurrency(preset)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              className="flex-2 font-bold"
            >
              <span>Buka Shift Kasir</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleCloseShift} className="space-y-4">
          <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-4 space-y-3 font-mono text-xs tabular-nums">
            <div className="flex justify-between text-slate-400">
              <span>Shift Dimulai:</span>
              <span className="text-white">{formatDateTimeIndonesian(activeShift.openedAt)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Modal Awal Laci:</span>
              <span className="text-white">{formatCurrency(activeShift.openingFloat)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Penjualan Tunai Shift ({activeShift.cashSalesCount || 0} struk):</span>
              <span className="text-emerald-400 font-bold">
                +{formatCurrency(systemCashSales)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-800 flex justify-between font-bold text-sm">
              <span className="text-white">Total Seharusnya di Laci:</span>
              <span className="text-amber-400">{formatCurrency(expectedTotalCash)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="physicalCashInput"
              className="text-xs font-bold uppercase tracking-wider text-slate-300"
            >
              Hitung Uang Fisik Aktual di Laci (Rp)
            </label>
            <Input
              id="physicalCashInput"
              type="number"
              min={0}
              value={physicalCashInput}
              onChange={(e) => setPhysicalCashInput(e.target.value)}
              placeholder="Masukkan total hitungan fisik"
              className="text-base font-bold text-white"
              required
              autoFocus
            />
          </div>

          {physicalCashInput !== '' && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
                discrepancy === 0
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : discrepancy < 0
                    ? 'bg-red-500/10 border-red-500/20 text-red-400'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}
            >
              <div className="flex items-center gap-2">
                {discrepancy === 0 ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {discrepancy === 0
                    ? 'Laci Seimbang (Uang Fisik Cocok)'
                    : discrepancy < 0
                      ? 'Selisih Kurang'
                      : 'Selisih Lebih'}
                </span>
              </div>
              <span className="font-mono font-bold text-sm tabular-nums">
                {discrepancy >= 0 ? '+' : ''}
                {formatCurrency(discrepancy)}
              </span>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Tutup Modal
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={submitting}
              disabled={physicalCashInput === '' || submitting}
              className="flex-2 font-bold"
            >
              Simpan Z-Report &amp; Tutup Shift
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
