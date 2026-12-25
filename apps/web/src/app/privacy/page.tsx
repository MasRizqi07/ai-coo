import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { buttonVariants } from '../../components/ui/Button';

export default function PrivacyPage() {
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
            Kebijakan Privasi AI COO
          </h1>
          <p className="text-sm text-ink-muted">Terakhir diperbarui: Desember 2026</p>
        </div>

        <div className="space-y-6 text-sm sm:text-base text-ink-secondary leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">1. Data yang Kami Simpan</h2>
            <p>
              AI COO menyimpan data operasional yang Anda masukkan untuk menjalankan toko Anda,
              meliputi profil usaha, akun pengguna (Pemilik dan Kasir), katalog produk, riwayat
              mutasi stok, transaksi penjualan, pencatatan kasbon, shift kasir, dan pengeluaran
              operasional.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">2. Isolasi Data Multi-Tenant</h2>
            <p>
              Setiap transaksi database diikat ke identitas perusahaan Anda menggunakan PostgreSQL
              Row-Level Security (RLS). Data toko Anda tidak dapat diakses oleh tenant lain, dan
              akses fitur sensitif dibatasi sesuai peran akun (OWNER vs STAFF).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">3. Pemrosesan Ringkasan AI</h2>
            <p>
              Saat fitur ringkasan AI dijalankan, sistem hanya mengirimkan ringkasan metrik agregat
              (total penjualan, produk menipis, dan status piutang) untuk menghasilkan rekomendasi
              operasional. Kata sandi dan token autentikasi tidak pernah dikirim ke layanan pihak
              ketiga.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-ink">4. Keamanan Akun &amp; Sesi</h2>
            <p>
              Kata sandi disimpan menggunakan hash kriptografi bcrypt. Token sesi disimpan di cookie
              HttpOnly pada browser Anda. Anda bertanggung jawab menjaga kerahasiaan akun Pemilik
              dan segera menonaktifkan akun staf yang sudah tidak bertugas melalui menu Pengaturan.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
