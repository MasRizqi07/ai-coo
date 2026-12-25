import Link from 'next/link';
import {
  ArrowRight,
  Brain,
  ShoppingBag,
  PackageCheck,
  CheckCircle2,
  ShieldCheck,
  Users,
  Clock,
  Wallet,
} from 'lucide-react';
import { getToken } from './actions/auth';
import { LandingNavbar } from '../components/landing-navbar';
import { LandingPreview } from '../components/landing-preview';
import { BrandLogo } from '../components/ui/BrandLogo';
import { buttonVariants } from '../components/ui/Button';

export default async function HomePage() {
  const token = await getToken();

  return (
    <div className="min-h-dvh bg-canvas text-ink overflow-x-clip">
      <LandingNavbar token={token} />

      <main>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-bold uppercase tracking-widest text-accent-text">
                Sistem Operasional &amp; Kasir UMKM Indonesia
              </p>

              <h1
                className="text-3xl sm:text-5xl font-extrabold tracking-tight text-ink leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Kasir cepat, stok selalu cocok, dan laporan harian siap tiap pagi.
              </h1>

              <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-xl">
                AI COO menyatukan kasir POS, rekonsiliasi shift laci uang, buku kasbon pelanggan,
                pengeluaran harian, dan rekomendasi tindakan berbasis data transaksi toko Anda.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <Link
                  href="/register"
                  className={buttonVariants({ variant: 'primary', size: 'lg' })}
                >
                  <span>Daftar Toko Gratis</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: 'outline', size: 'lg' })}
                >
                  Masuk ke Akun Toko
                </Link>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-line text-xs">
                <div>
                  <dt className="font-bold text-ink">Zona Waktu WIB</dt>
                  <dd className="text-ink-muted mt-0.5">Rekap harian mengikuti Asia/Jakarta</dd>
                </div>
                <div>
                  <dt className="font-bold text-ink">Isolasi RLS</dt>
                  <dd className="text-ink-muted mt-0.5">Data antar toko terpisah di level database</dd>
                </div>
                <div>
                  <dt className="font-bold text-ink">Stok Atomik</dt>
                  <dd className="text-ink-muted mt-0.5">Mencegah stok minus saat kasir sibuk</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <LandingPreview />
            </div>
          </div>
        </section>

        <section id="fitur" className="border-t border-line bg-surface py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-accent-text">
                Cakupan Operasional
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                Enam modul kerja harian dalam satu buku kas
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <article className="rounded-2xl border border-line bg-canvas p-6 space-y-2.5">
                <ShoppingBag className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="text-base font-bold text-ink">Kasir POS &amp; Scan Barcode</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Tambah item via klik atau scanner SKU, terapkan diskon, tahan pesanan sementara,
                  dan cetak struk thermal 58mm/80mm atau kirim via WhatsApp.
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-canvas p-6 space-y-2.5">
                <Clock className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="text-base font-bold text-ink">Shift Kasir &amp; Z-Report</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Catat modal awal laci, pantau uang tunai yang seharusnya ada dikurangi pengeluaran
                  kas, lalu hitung selisih aktual saat tutup shift.
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-canvas p-6 space-y-2.5">
                <PackageCheck className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="text-base font-bold text-ink">Kartu Stok &amp; Opname</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Setiap penjualan, pembatalan, restok, dan koreksi opname terekam di buku mutasi
                  stok lengkap dengan saldo sebelum dan sesudah.
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-canvas p-6 space-y-2.5">
                <Users className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="text-base font-bold text-ink">Pelanggan &amp; Buku Kasbon</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Piutang kasbon dipisahkan dari pemasukan tunai agar kasir tidak salah hitung.
                  Mendukung cicilan bertahap dan pengingat WhatsApp.
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-canvas p-6 space-y-2.5">
                <Wallet className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="text-base font-bold text-ink">Pengeluaran Operasional</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Catat pembelian bahan baku, listrik, gaji, dan sewa agar dashboard menampilkan
                  laba bersih nyata setelah HPP dan biaya operasional.
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-canvas p-6 space-y-2.5">
                <Brain className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="text-base font-bold text-ink">Ringkasan AI Terverifikasi</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Briefing pagi pukul 06:00 WIB merangkum produk menipis, piutang lewat jatuh tempo,
                  dan status checklist tindakan yang tersimpan di server.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="alur" className="border-t border-line py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-accent-text">
                Ritme Harian Toko
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                Dari buka toko pagi sampai tutup kasir malam
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Peran Pemilik dan Kasir dipisahkan secara tegas. Kasir fokus melayani transaksi dan
                shift, sementara Pemilik memantau margin, pembatalan transaksi, dan manajemen tim.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-5 flex gap-4">
                <span className="font-mono text-sm font-bold text-accent-text shrink-0 pt-0.5">
                  01
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink">Pagi: Cek briefing &amp; buka shift</h3>
                  <p className="text-sm text-ink-secondary mt-1">
                    Pemilik memeriksa daftar stok kritis dan kasbon jatuh tempo di Dashboard. Kasir
                    membuka shift dengan mencatat modal uang pecahan di laci.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 flex gap-4">
                <span className="font-mono text-sm font-bold text-accent-text shrink-0 pt-0.5">
                  02
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink">Siang: Transaksi, stok, dan biaya kas</h3>
                  <p className="text-sm text-ink-secondary mt-1">
                    Setiap penjualan memotong stok dan memperbarui laporan harian WIB secara
                    langsung. Pembelian es batu atau plastik dari laci dicatat di menu Pengeluaran.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 flex gap-4">
                <span className="font-mono text-sm font-bold text-accent-text shrink-0 pt-0.5">
                  03
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink">Malam: Tutup shift &amp; cek selisih</h3>
                  <p className="text-sm text-ink-secondary mt-1">
                    Kasir menghitung uang fisik laci dan membandingkannya dengan angka ekspektasi
                    sistem. Z-Report mencatat rincian Tunai, QRIS, Transfer, Kasbon, dan Void.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="skenario" className="border-t border-line bg-surface py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-accent-text">
                Skenario Penerapan
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                Menyesuaikan pola kerja berbagai jenis UMKM
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-line bg-canvas p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-accent-text">Warkop &amp; Kuliner</p>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">Kecepatan antrean &amp; bahan baku</h3>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                    Tombol nominal cepat untuk transaksi tunai, tahan pesanan meja yang belum bayar,
                    dan pengingat stok sebelum jam sibuk sore.
                  </p>
                </div>
                <p className="text-xs text-ink-muted pt-3 border-t border-line">
                  Cocok untuk kedai kopi, rumah makan, dan bakery.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-canvas p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-accent-text">Toko Kelontong &amp; Material</p>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">Kontrol kasbon &amp; akurasi stok</h3>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                    Input barcode/SKU langsung di kasir, satuan fleksibel (pcs, kg, sak, dus), dan
                    pelunasan kasbon bertahap dengan jejak audit.
                  </p>
                </div>
                <p className="text-xs text-ink-muted pt-3 border-t border-line">
                  Cocok untuk toko sembako, minimarket mandiri, dan toko bangunan.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-canvas p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-accent-text">Laundry &amp; Bengkel</p>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">Pelanggan rutin &amp; pencatatan jasa</h3>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                    Kelompokkan pelanggan VIP dan Loyal otomatis dari total belanja, lalu kirim
                    struk atau pengingat ambil barang lewat WhatsApp.
                  </p>
                </div>
                <p className="text-xs text-ink-muted pt-3 border-t border-line">
                  Cocok untuk laundry kiloan, bengkel motor, dan jasa perawatan.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="arsitektur" className="border-t border-line py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-line bg-surface p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-success">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Arsitektur Data Terjaga</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                  Dibangun untuk transaksi nyata, bukan sekadar tampilan
                </h2>
                <ul className="space-y-2.5 text-sm text-ink-secondary">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-1" aria-hidden="true" />
                    <span>
                      PostgreSQL Row-Level Security (RLS) menjaga data penjualan, stok, dan pelanggan
                      tetap terisolasi per toko.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-1" aria-hidden="true" />
                    <span>
                      Pembatalan (void) transaksi otomatis mengembalikan stok, menurunkan piutang
                      kasbon terkait, dan mencatat jejak audit.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-1" aria-hidden="true" />
                    <span>
                      Mendukung tema gelap untuk shift malam dan tema terang untuk kasir di bawah
                      cahaya siang.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3">
                <Link
                  href="/register"
                  className={buttonVariants({ variant: 'primary', size: 'lg', className: 'w-full' })}
                >
                  <span>Buat Akun Toko Sekarang</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: 'outline', size: 'lg', className: 'w-full' })}
                >
                  Sudah Punya Akun? Masuk
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-ink-muted">
          <div className="space-y-1.5">
            <BrandLogo size="sm" badgeText="UMKM" />
            <p>Sistem operasional, kasir POS, dan ringkasan bisnis untuk UMKM Indonesia.</p>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-medium text-ink-secondary">
            <a href="#fitur" className="hover:text-ink transition-colors">
              Fitur
            </a>
            <a href="#alur" className="hover:text-ink transition-colors">
              Alur Kerja
            </a>
            <Link href="/privacy" className="hover:text-ink transition-colors">
              Kebijakan Privasi
            </Link>
            <Link href="/terms" className="hover:text-ink transition-colors">
              Syarat Layanan
            </Link>
            <Link href="/login" className="hover:text-ink transition-colors">
              Masuk
            </Link>
          </div>

          <p>&copy; {new Date().getFullYear()} AI COO Platform.</p>
        </div>
      </footer>
    </div>
  );
}
