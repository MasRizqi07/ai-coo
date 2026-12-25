'use client';

import * as React from 'react';
import { Banknote, Building2, CreditCard, QrCode, AlertCircle } from 'lucide-react';
import { PaymentMethod } from '@ai-coo/shared-types';
import { Modal } from '../../../../components/ui/Modal';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Label } from '../../../../components/ui/Label';
import { cn, formatCurrency } from '../../../../lib/utils';

export interface PaymentConfirmationPayload {
  paymentMethod: PaymentMethod;
  paidAmount: number;
  changeAmount: number;
  dueDate?: string;
  notes?: string;
}

export interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalAmount: number;
  subtotalAmount?: number;
  discountAmount?: number;
  taxAmount?: number;
  hasSelectedCustomer: boolean;
  customerName?: string;
  loading?: boolean;
  onConfirm: (payload: PaymentConfirmationPayload) => Promise<void> | void;
}

export function PaymentModal({
  isOpen,
  onClose,
  totalAmount,
  subtotalAmount,
  discountAmount = 0,
  taxAmount = 0,
  hasSelectedCustomer,
  customerName,
  loading = false,
  onConfirm,
}: PaymentModalProps) {
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>(PaymentMethod.CASH);
  const [paidInput, setPaidInput] = React.useState<string>(String(totalAmount));
  const [dueDate, setDueDate] = React.useState<string>('');
  const [notes, setNotes] = React.useState<string>('');

  React.useEffect(() => {
    if (isOpen) {
      setPaymentMethod(PaymentMethod.CASH);
      setPaidInput(String(totalAmount));
      setDueDate('');
      setNotes('');
    }
  }, [isOpen, totalAmount]);

  const paidNumeric = Number(paidInput) || 0;
  const isCash = paymentMethod === PaymentMethod.CASH;
  const isKasbon = paymentMethod === PaymentMethod.KASBON;
  const changeAmount = isCash ? Math.max(0, paidNumeric - totalAmount) : 0;
  const isInsufficientCash = isCash && paidNumeric < totalAmount;
  const isKasbonBlocked = isKasbon && !hasSelectedCustomer;

  const quickCashOptions = React.useMemo(() => {
    const presets = [totalAmount, 20000, 50000, 100000, 200000];
    return Array.from(new Set(presets.filter((v) => v >= totalAmount))).slice(0, 4);
  }, [totalAmount]);

  const methods: Array<{
    value: PaymentMethod;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { value: PaymentMethod.CASH, label: 'Tunai', icon: Banknote },
    { value: PaymentMethod.QRIS, label: 'QRIS', icon: QrCode },
    { value: PaymentMethod.TRANSFER, label: 'Transfer', icon: Building2 },
    { value: PaymentMethod.KASBON, label: 'Kasbon', icon: CreditCard },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isInsufficientCash || isKasbonBlocked) return;

    await onConfirm({
      paymentMethod,
      paidAmount: isKasbon ? 0 : isCash ? paidNumeric : totalAmount,
      changeAmount: isCash ? changeAmount : 0,
      dueDate: isKasbon && dueDate ? dueDate : undefined,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title="Pembayaran Transaksi"
      description={
        customerName ? `Pelanggan: ${customerName}` : 'Transaksi pembeli umum (Walk-in)'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl border border-line bg-elevated p-4 space-y-1.5">
          {subtotalAmount !== undefined && (discountAmount > 0 || taxAmount > 0) && (
            <>
              <div className="flex justify-between text-xs text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(subtotalAmount)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-xs text-success">
                  <span>Diskon</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-xs text-ink-secondary">
                  <span>Pajak</span>
                  <span className="font-mono tabular-nums">{formatCurrency(taxAmount)}</span>
                </div>
              )}
            </>
          )}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Total Tagihan
            </span>
            <span className="text-2xl font-extrabold font-mono tabular-nums text-accent-text">
              {formatCurrency(totalAmount)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Metode Pembayaran</Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {methods.map((method) => {
              const Icon = method.icon;
              const selected = paymentMethod === method.value;
              return (
                <button
                  key={method.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setPaymentMethod(method.value);
                    if (method.value === PaymentMethod.CASH) {
                      setPaidInput(String(totalAmount));
                    }
                  }}
                  className={cn(
                    'flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected
                      ? 'border-accent bg-[var(--accent-soft)] text-accent-text'
                      : 'border-line bg-elevated text-ink-secondary hover:text-ink',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{method.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isCash && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="paid-amount" required>
                Uang Tunai Diterima (Rp)
              </Label>
              <Input
                id="paid-amount"
                type="number"
                min={0}
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                error={
                  isInsufficientCash
                    ? `Kurang ${formatCurrency(totalAmount - paidNumeric)}`
                    : undefined
                }
                className="font-mono text-base font-bold"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {quickCashOptions.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setPaidInput(String(amount))}
                  className="min-h-[40px] rounded-lg border border-line-control bg-elevated px-3 py-1.5 text-xs font-mono font-semibold text-ink hover:border-accent transition-colors"
                >
                  {amount === totalAmount ? 'Uang Pas' : formatCurrency(amount)}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-3">
              <span className="text-xs font-semibold text-ink-secondary">Uang Kembalian</span>
              <span className="text-base font-extrabold font-mono tabular-nums text-success">
                {formatCurrency(changeAmount)}
              </span>
            </div>
          </div>
        )}

        {isKasbon && (
          <div className="space-y-3">
            {!hasSelectedCustomer ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3.5 text-xs font-semibold text-danger"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Wajib Pilih Pelanggan CRM untuk Kasbon</span>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5 text-xs text-ink">
                Tagihan sebesar{' '}
                <strong className="font-mono tabular-nums">{formatCurrency(totalAmount)}</strong>{' '}
                akan dicatat sebagai piutang kasbon (belum lunas, pemasukan tunai Rp 0).
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="kasbon-due">Tanggal Jatuh Tempo (Opsional)</Label>
              <Input
                id="kasbon-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isKasbonBlocked}
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="sale-notes">Catatan Struk (Opsional)</Label>
          <Input
            id="sale-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Tanpa es / antar ke alamat"
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-line">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={loading}
            disabled={isInsufficientCash || isKasbonBlocked}
          >
            Konfirmasi &amp; Cetak Struk
          </Button>
        </div>
      </form>
    </Modal>
  );
}
