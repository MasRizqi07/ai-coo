import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { buttonVariants } from '../../components/ui/Button';

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="rounded-xl p-1">
            <BrandLogo size="sm" badgeText="UMKM" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-accent-text">Dokumen Legal</p>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
            Syarat &amp; Ketentuan Layanan
          </h1>
          <p className="text-sm text-ink-muted">Terakhir diperbarui: Desember 2026</p>
        </div>

        <div className="space-y-6 text-sm sm:text-base text-ink-secondary leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">1. Ruang Lingkup Layanan</h2>
            <p>
              AI COO menyediakan perangkat lunak pencatatan transaksi kasir (POS), inventaris,
              kasbon, shift kasir, pengeluaran operasional, dan rekomendasi bisnis untuk usaha mikro,
              kecil, dan menengah.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">2. Tanggung Jawab Data &amp; Pembukuan</h2>
            <p>
              Pemilik usaha bertanggung jawab penuh atas keakuratan harga jual, harga pokok (HPP),
              tarif pajak, stok fisik hasil opname, serta pelaporan pajak atau pembukuan resmi sesuai
              peraturan perundang-undangan Indonesia.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">3. Sifat Rekomendasi AI</h2>
            <p>
              Rekomendasi yang dihasilkan modul AI bersifat alat bantu keputusan operasional. Keputusan
              pembelian stok, penagihan kasbon, maupun perubahan harga tetap berada di bawah kendali
              dan persetujuan Pemilik usaha.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">4. Akses Peran Pengguna</h2>
            <p>
              Akun dengan peran OWNER memiliki kewenangan penuh atas profil usaha, penghapusan data,
              pembatalan transaksi (void), dan manajemen akun staf. Akun STAFF hanya diperuntukkan
              bagi operasional kasir harian.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
