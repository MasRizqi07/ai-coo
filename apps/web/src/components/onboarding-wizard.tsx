'use client';

import * as React from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Label } from './ui/Label';
import { CheckCircle2, Store, Zap, ArrowRight, ArrowLeft, PackagePlus } from 'lucide-react';
import { createProductAction } from '../app/actions/products';
import { completeOnboardingAction, updateCompanyAction } from '../app/actions/companies';
import { toast } from 'sonner';

interface OnboardingWizardProps {
  isOpen: boolean;
  onClose: () => void;
  companyName: string;
  businessType: string;
  businessLabel: string;
}

type TemplateKey = 'WARKOP' | 'RETAIL' | 'LAUNDRY' | 'BENGKEL';

const TEMPLATE_CATALOG: Record<
  TemplateKey,
  {
    title: string;
    badge: string;
    summary: string;
    items: Array<{
      name: string;
      category: string;
      unit: string;
      price: number;
      costPrice: number;
      stockQuantity: number;
      minStockLevel: number;
    }>;
  }
> = {
  WARKOP: {
    title: 'Warkop & Kedai Kopi',
    badge: 'Kuliner',
    summary: 'Kopi Susu Aren, Es Teh Manis, Mi Goreng Telur, Roti Bakar.',
    items: [
      { name: 'Kopi Susu Gula Aren', category: 'Minuman', unit: 'gelas', price: 18000, costPrice: 9500, stockQuantity: 100, minStockLevel: 15 },
      { name: 'Es Teh Manis', category: 'Minuman', unit: 'gelas', price: 6000, costPrice: 2000, stockQuantity: 150, minStockLevel: 20 },
      { name: 'Mi Goreng Telur', category: 'Makanan', unit: 'porsi', price: 13000, costPrice: 6500, stockQuantity: 80, minStockLevel: 10 },
      { name: 'Roti Bakar Coklat Keju', category: 'Makanan', unit: 'porsi', price: 16000, costPrice: 8000, stockQuantity: 50, minStockLevel: 10 },
    ],
  },
  RETAIL: {
    title: 'Toko Kelontong & Sembako',
    badge: 'Retail',
    summary: 'Minyak Goreng 1L, Beras 5kg, Air Mineral 600ml, Gula Pasir 1kg.',
    items: [
      { name: 'Minyak Goreng 1L', category: 'Sembako', unit: 'botol', price: 19500, costPrice: 16800, stockQuantity: 40, minStockLevel: 10 },
      { name: 'Beras Premium 5kg', category: 'Sembako', unit: 'karung', price: 74000, costPrice: 66000, stockQuantity: 25, minStockLevel: 5 },
      { name: 'Air Mineral 600ml', category: 'Minuman', unit: 'botol', price: 3500, costPrice: 2200, stockQuantity: 120, minStockLevel: 24 },
      { name: 'Gula Pasir 1kg', category: 'Sembako', unit: 'pack', price: 17500, costPrice: 15200, stockQuantity: 50, minStockLevel: 10 },
    ],
  },
  LAUNDRY: {
    title: 'Jasa Laundry Kiloan',
    badge: 'Jasa',
    summary: 'Cuci Kering Lipat, Cuci Setrika Reguler, Express 6 Jam, Cuci Bedcover.',
    items: [
      { name: 'Cuci Kering Lipat', category: 'Kiloan', unit: 'kg', price: 6000, costPrice: 2500, stockQuantity: 500, minStockLevel: 20 },
      { name: 'Cuci Setrika Reguler', category: 'Kiloan', unit: 'kg', price: 8000, costPrice: 3500, stockQuantity: 500, minStockLevel: 20 },
      { name: 'Laundry Express 6 Jam', category: 'Express', unit: 'kg', price: 14000, costPrice: 5000, stockQuantity: 300, minStockLevel: 15 },
      { name: 'Cuci Bedcover Besar', category: 'Satuan', unit: 'pcs', price: 35000, costPrice: 12000, stockQuantity: 100, minStockLevel: 10 },
    ],
  },
  BENGKEL: {
    title: 'Bengkel & Toko Bangunan',
    badge: 'Material / Servis',
    summary: 'Oli Mesin 0.8L, Servis Ringan, Semen 50kg, Cat Tembok 5kg.',
    items: [
      { name: 'Oli Mesin Matic 0.8L', category: 'Pelumas', unit: 'botol', price: 55000, costPrice: 43000, stockQuantity: 40, minStockLevel: 8 },
      { name: 'Jasa Servis Ringan', category: 'Jasa', unit: 'paket', price: 45000, costPrice: 15000, stockQuantity: 999, minStockLevel: 10 },
      { name: 'Semen Portland 50kg', category: 'Material', unit: 'sak', price: 68000, costPrice: 60000, stockQuantity: 60, minStockLevel: 15 },
      { name: 'Cat Tembok Interior 5kg', category: 'Cat', unit: 'galon', price: 145000, costPrice: 118000, stockQuantity: 20, minStockLevel: 5 },
    ],
  },
};

export function OnboardingWizard({
  isOpen,
  onClose,
  companyName: initialCompanyName,
  businessLabel,
}: OnboardingWizardProps) {
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [companyName, setCompanyName] = React.useState(initialCompanyName);
  const [loading, setLoading] = React.useState(false);
  const [importedCount, setImportedCount] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState('');

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!companyName.trim()) {
      setErrorMsg('Nama usaha wajib diisi.');
      return;
    }

    setLoading(true);
    const res = await updateCompanyAction({ name: companyName.trim() });
    setLoading(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Gagal menyimpan profil usaha.');
      return;
    }
    setStep(2);
  }

  async function handleImportTemplates(key: TemplateKey) {
    setErrorMsg('');
    setLoading(true);
    const template = TEMPLATE_CATALOG[key];
    let created = 0;
    let firstError = '';

    for (const item of template.items) {
      const fd = new FormData();
      fd.append('name', item.name);
      fd.append('category', item.category);
      fd.append('unit', item.unit);
      fd.append('price', String(item.price));
      fd.append('costPrice', String(item.costPrice));
      fd.append('stockQuantity', String(item.stockQuantity));
      fd.append('minStockLevel', String(item.minStockLevel));
      const res = await createProductAction(fd);
      if (res.success) {
        created += 1;
      } else if (!firstError) {
        firstError = res.error || 'Sebagian produk gagal disimpan.';
      }
    }

    setLoading(false);
    if (created === 0) {
      setErrorMsg(firstError || 'Gagal mengimpor produk template.');
      return;
    }

    setImportedCount(created);
    if (firstError) {
      toast.warning(`${created} produk ditambahkan. Sebagian gagal: ${firstError}`);
    } else {
      toast.success(`${created} produk template berhasil ditambahkan.`);
    }
    setStep(3);
  }

  async function handleComplete() {
    setLoading(true);
    const res = await completeOnboardingAction();
    setLoading(false);
    if (!res.success) {
      toast.error(res.error || 'Gagal menyimpan status panduan awal.');
      return;
    }
    toast.success('Pengaturan awal selesai. Toko siap beroperasi.');
    onClose();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleComplete}
      maxWidth="lg"
      title={
        step === 1
          ? 'Langkah 1: Konfirmasi Profil Usaha'
          : step === 2
            ? 'Langkah 2: Siapkan Katalog Awal'
            : 'Langkah 3: Toko Siap Beroperasi'
      }
      description={`Panduan persiapan toko (${step} dari 3)`}
    >
      <div className="space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs font-medium text-danger"
          >
            {errorMsg}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <p className="text-sm text-ink-secondary leading-relaxed">
              Nama usaha ini akan tampil pada struk kasir, pesan WhatsApp pelanggan, dan ringkasan harian.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="ob-name" required>
                Nama Usaha / Toko
              </Label>
              <Input
                id="ob-name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Nama toko Anda"
                required
              />
            </div>

            <div className="rounded-xl border border-line bg-elevated p-3.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-ink-muted">
                <Store className="h-4 w-4 text-accent-text" aria-hidden="true" />
                Kategori Usaha Terdaftar
              </span>
              <span className="font-bold text-ink">{businessLabel}</span>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleComplete}
                disabled={loading}
              >
                Lewati Panduan
              </Button>
              <Button type="submit" variant="primary" loading={loading}>
                <span>Lanjut ke Katalog</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-ink-secondary leading-relaxed">
              Pilih paket contoh katalog agar kasir langsung bisa dicoba, atau lewati untuk menambah produk sendiri.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(TEMPLATE_CATALOG) as TemplateKey[]).map((key) => {
                const tpl = TEMPLATE_CATALOG[key];
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={loading}
                    onClick={() => handleImportTemplates(key)}
                    className="text-left rounded-xl border border-line bg-elevated p-4 hover:border-accent transition-colors space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-accent-text">
                        {tpl.badge}
                      </span>
                      <span className="text-[11px] text-ink-muted tabular-nums">
                        {tpl.items.length} item
                      </span>
                    </div>
                    <p className="text-sm font-bold text-ink">{tpl.title}</p>
                    <p className="text-xs text-ink-muted leading-relaxed">{tpl.summary}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-line">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep(1)}
                disabled={loading}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(3)}
                disabled={loading}
              >
                <span>Isi Produk Manual Nanti</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5 py-1">
            <div className="flex items-center gap-3 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-soft)] p-4">
              <CheckCircle2 className="h-6 w-6 text-success shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-ink">Persiapan awal selesai</p>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {importedCount > 0
                    ? `${importedCount} produk berhasil disimpan ke katalog kasir Anda.`
                    : 'Anda dapat menambahkan produk kapan saja melalui menu Produk & Stok.'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-elevated p-4 space-y-2 text-xs text-ink-secondary">
              <p className="font-bold text-ink flex items-center gap-2">
                <PackagePlus className="h-4 w-4 text-accent-text" aria-hidden="true" />
                Langkah pertama yang disarankan
              </p>
              <p className="leading-relaxed">
                Buka menu <strong>Shift Kasir</strong> atau <strong>Kasir POS</strong> untuk mencatat modal laci awal dan melakukan transaksi pertama Anda.
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={loading}
              onClick={handleComplete}
              className="w-full"
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span>Mulai Gunakan AI COO</span>
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
