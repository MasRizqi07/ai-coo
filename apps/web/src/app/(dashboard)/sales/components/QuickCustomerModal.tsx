'use client';

import * as React from 'react';
import { UserPlus } from 'lucide-react';
import { Customer } from '@ai-coo/shared-types';
import { Modal } from '../../../../components/ui/Modal';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Label } from '../../../../components/ui/Label';
import { createCustomerAction } from '../../../actions/customers';
import { toast } from 'sonner';

interface QuickCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCustomerCreated: (customer: Customer) => void;
}

export function QuickCustomerModal({
  isOpen,
  onClose,
  onCustomerCreated,
}: QuickCustomerModalProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const res = await createCustomerAction(formData);
    setLoading(false);

    if (res.success && res.customer) {
      toast.success(`Pelanggan ${res.customer.name} berhasil ditambahkan.`);
      onCustomerCreated(res.customer);
      onClose();
    } else {
      setError(res.error || 'Gagal menambahkan pelanggan.');
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm"
      title="Tambah Pelanggan Cepat"
      description="Pelanggan baru langsung terpilih untuk transaksi kasir saat ini."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs font-medium text-danger"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="qc-name" required>
            Nama Pelanggan
          </Label>
          <Input id="qc-name" name="name" placeholder="Contoh: Ibu Siti" required />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="qc-phone">Nomor WhatsApp</Label>
          <Input
            id="qc-phone"
            name="phone"
            type="tel"
            placeholder="081234567890"
            helperText="Gunakan format 08... atau 628... untuk kirim struk WA."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="qc-address">Alamat (Opsional)</Label>
          <Input id="qc-address" name="address" placeholder="Jl. Merdeka No. 12" />
        </div>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-line">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Batal
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Simpan &amp; Pilih</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
