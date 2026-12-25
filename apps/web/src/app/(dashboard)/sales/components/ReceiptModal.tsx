'use client';

import * as React from 'react';
import { CheckCircle2, MessageCircle, Printer } from 'lucide-react';
import { Sale } from '@ai-coo/shared-types';
import { Modal } from '../../../../components/ui/Modal';
import { Button, buttonVariants } from '../../../../components/ui/Button';
import {
  formatCurrency,
  formatDateTimeIndonesian,
  formatPhoneNumberIndonesian,
} from '../../../../lib/utils';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter?: string | null;
  cashierName: string;
}

export function ReceiptModal({
  isOpen,
  onClose,
  sale,
  storeName,
  storeAddress,
  storePhone,
  receiptFooter,
  cashierName,
}: ReceiptModalProps) {
  if (!sale) return null;

  const receiptCode = sale.receiptNumber || `TRX-${sale.id.slice(0, 8).toUpperCase()}`;
  const customerPhone = formatPhoneNumberIndonesian(sale.customer?.phone);

  const itemsLines = (sale.items || [])
    .map(
      (item) =>
        `- ${item.product?.name || 'Produk'} (${item.quantity}x) = ${formatCurrency(
          item.quantity * item.priceAtSale,
        )}`,
    )
    .join('\n');

  const waMessage = encodeURIComponent(
    [
      `*STRUK DIGITAL ${storeName.toUpperCase()}*`,
      `No: ${receiptCode}`,
      `Waktu: ${formatDateTimeIndonesian(sale.date)}`,
      `Kasir: ${sale.cashierName || cashierName}`,
      '',
      itemsLines,
      '',
      sale.discountAmount && sale.discountAmount > 0
        ? `Diskon: -${formatCurrency(sale.discountAmount)}`
        : null,
      sale.taxAmount && sale.taxAmount > 0 ? `Pajak: ${formatCurrency(sale.taxAmount)}` : null,
      `*Total: ${formatCurrency(sale.amount)}*`,
      `Metode: ${sale.paymentMethod}`,
      sale.paymentMethod === 'KASBON'
        ? `Status: Piutang Kasbon (Belum Lunas)`
        : `Bayar: ${formatCurrency(sale.paidAmount ?? sale.amount)} | Kembali: ${formatCurrency(
            sale.changeAmount ?? 0,
          )}`,
      '',
      receiptFooter || 'Terima kasih telah berbelanja.',
    ]
      .filter(Boolean)
      .join('\n'),
  );

  const waHref = customerPhone
    ? `https://wa.me/${customerPhone}?text=${waMessage}`
    : `https://wa.me/?text=${waMessage}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm"
      title={
        <span className="inline-flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          Transaksi Berhasil
        </span>
      }
      description={`Nomor struk: ${receiptCode}`}
    >
      <div className="space-y-4">
        <div className="receipt-printable rounded-xl border border-line bg-white p-4 text-slate-900 font-mono text-xs space-y-3">
          <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
            <p className="text-sm font-bold uppercase">{storeName}</p>
            {storeAddress && <p className="text-[11px] text-slate-600 mt-0.5">{storeAddress}</p>}
            {storePhone && <p className="text-[11px] text-slate-600">{storePhone}</p>}
          </div>

          <div className="space-y-0.5 text-[11px] text-slate-700 border-b border-dashed border-slate-300 pb-2">
            <div className="flex justify-between">
              <span>No Struk</span>
              <span className="font-semibold">{receiptCode}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu</span>
              <span>{formatDateTimeIndonesian(sale.date)}</span>
            </div>
            <div className="flex justify-between">
              <span>Kasir</span>
              <span>{sale.cashierName || cashierName}</span>
            </div>
            {sale.customer?.name && (
              <div className="flex justify-between">
                <span>Pelanggan</span>
                <span>{sale.customer.name}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2.5">
            {(sale.items || []).map((item, idx) => (
              <div key={item.id || idx} className="space-y-0.5">
                <p className="font-semibold text-slate-900">{item.product?.name || 'Produk'}</p>
                <div className="flex justify-between text-[11px] text-slate-700 tabular-nums">
                  <span>
                    {item.quantity} x {formatCurrency(item.priceAtSale)}
                  </span>
                  <span className="font-semibold">
                    {formatCurrency(item.quantity * item.priceAtSale)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 text-[11px] tabular-nums">
            {sale.subtotalAmount && (sale.discountAmount || sale.taxAmount) ? (
              <div className="flex justify-between text-slate-700">
                <span>Subtotal</span>
                <span>{formatCurrency(sale.subtotalAmount)}</span>
              </div>
            ) : null}
            {sale.discountAmount && sale.discountAmount > 0 ? (
              <div className="flex justify-between text-slate-700">
                <span>Diskon</span>
                <span>-{formatCurrency(sale.discountAmount)}</span>
              </div>
            ) : null}
            {sale.taxAmount && sale.taxAmount > 0 ? (
              <div className="flex justify-between text-slate-700">
                <span>Pajak</span>
                <span>{formatCurrency(sale.taxAmount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-sm font-bold text-slate-950 pt-1 border-t border-dashed border-slate-300">
              <span>TOTAL</span>
              <span>{formatCurrency(sale.amount)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Metode ({sale.paymentMethod})</span>
              <span>{formatCurrency(sale.paidAmount ?? (sale.paymentMethod === 'KASBON' ? 0 : sale.amount))}</span>
            </div>
            {sale.paymentMethod === 'CASH' && (
              <div className="flex justify-between text-slate-700">
                <span>Kembalian</span>
                <span>{formatCurrency(sale.changeAmount ?? 0)}</span>
              </div>
            )}
          </div>

          {sale.notes && (
            <p className="text-[11px] text-slate-600 border-t border-dashed border-slate-300 pt-2">
              Catatan: {sale.notes}
            </p>
          )}

          <p className="text-center text-[11px] text-slate-600 border-t border-dashed border-slate-300 pt-2.5">
            {receiptFooter || 'Terima kasih atas kunjungan Anda.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 print-hidden">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak Struk</span>
          </Button>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'primary' })}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Kirim WhatsApp</span>
          </a>
        </div>

        <Button variant="ghost" onClick={onClose} className="w-full print-hidden">
          Transaksi Berikutnya
        </Button>
      </div>
    </Modal>
  );
}
