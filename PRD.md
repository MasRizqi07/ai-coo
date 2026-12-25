# Product Requirements Document (PRD): AI COO

Dokumen kebutuhan produk untuk **AI COO**, platform operasional harian, kasir POS, pencatatan stok, kasbon, shift kasir, pengeluaran, dan penasihat bisnis berbasis data untuk UMKM Indonesia.

---

## 1. Ringkasan Eksekutif & Masalah yang Diselesaikan

UMKM Indonesia (warkop, kedai kopi, toko kelontong, toko bangunan, laundry, bengkel, distributor) kerap menghadapi empat masalah operasional utama:
1. **Data Terpecah:** Catatan penjualan, kasbon pelanggan, belanja bahan, dan stok berada di buku tulis atau aplikasi berbeda sehingga pemilik tidak tahu laba bersih aktual.
2. **Selisih Kas Laci & Kasbon Tidak Tertagih:** Uang kasbon tercampur dengan omset tunai, pengeluaran kecil dari laci kasir tidak tercatat, dan tidak ada Z-Report saat pergantian shift.
3. **Stok Minus & Kehabisan Barang Laris:** Stok tidak terpotong otomatis saat jam ramai, tidak ada kartu mutasi stok atau catatan hasil stok opname.
4. **Kurangnya Pengarahan Harian:** Pemilik usaha tidak sempat mengolah angka transaksi mentah menjadi daftar prioritas tindakan setiap pagi.

**Solusi AI COO:** Menyatukan seluruh transaksi kasir, kasbon, shift, stok, dan biaya operasional dalam satu buku kas berbasis WIB (`Asia/Jakarta`), lalu mengubah data nyata tersebut menjadi briefing prioritas harian dengan tombol aksi langsung.

---

## 2. Target Pengguna & Persona

| Persona | Profil Usaha | Masalah Utama | Solusi Inti di AI COO |
| :--- | :--- | :--- | :--- |
| **Pemilik Warkop / Kafe** | 3-8 staf, antrean ramai sore/malam, bahan cepat habis. | Susu/kopi habis mendadak, uang laci tidak cocok saat ganti shift. | Kasir cepat (`F2` & `Ctrl+Enter`), tahan pesanan, Z-Report shift, peringatan stok kritis. |
| **Pemilik Toko Kelontong / Material** | Ratusan SKU, banyak pelanggan langganan berhutang (kasbon). | Piutang kasbon lupa ditagih, stok fisik berbeda dengan catatan. | Scan barcode/SKU, buku kasbon terpisah dari tunai, cicilan bertahap, stok opname & kartu mutasi. |
| **Pemilik Laundry / Bengkel** | Pelanggan berulang (repeat customer) dengan jasa & barang. | Sulit membedakan pelanggan VIP/Loyal dan mencatat pengeluaran harian. | Segmentasi otomatis VIP/Loyal, struk & sapaan WhatsApp, catatan pengeluaran harian (OpEx). |

---

## 3. Ruang Lingkup Produk Terimplementasi

### 3.1 Autentikasi, Multi-Tenant & RBAC
- Pendaftaran toko (`Company`) dengan 7 kategori usaha (`WARKOP`, `RETAIL`, `TOKO_BANGUNAN`, `LAUNDRY`, `BENGKEL`, `DISTRIBUTOR`, `OTHER`) dan akun awal `OWNER`.
- Manajemen akun tim (`OWNER` dan `STAFF`) oleh pemilik: tambah kasir, aktifkan/nonaktifkan akun, dan reset kata sandi.
- Isolasi data ketat per toko di level PostgreSQL (`FORCE ROW LEVEL SECURITY` pada 16 tabel tenant).
- Pemisahan rute otomatis: login `OWNER` masuk ke `/dashboard`, login `STAFF` masuk langsung ke `/sales`.

### 3.2 Kasir POS & Struk Thermal (`/sales`)
- Grid produk responsif + pencarian instan + scan barcode/SKU dengan tombol `Enter`.
- Diskon Rupiah, pajak POS opsional dari profil toko (`taxRatePct`), catatan struk, dan fitur **Tahan Pesanan** (park/resume order).
- Metode pembayaran: `CASH` (tombol pecahan cepat + validasi kurang bayar), `QRIS`, `TRANSFER`, dan `KASBON` (wajib memilih pelanggan CRM + opsional tanggal jatuh tempo).
- Struk digital dengan dukungan cetak thermal `@media print` (`58mm`/`80mm`) dan tombol kirim WhatsApp.

### 3.3 Riwayat Transaksi, Pelunasan Kasbon & Void (`/sales/history`)
- Filter tanggal WIB (`Hari Ini`, `7 Hari`, `30 Hari`, `Semua`), metode pembayaran, dan status (`Selesai`, `Kasbon Belum Lunas`, `Void`).
- Ekspor CSV aman dari formula injection spreadsheet.
- Drawer detail transaksi untuk cetak ulang struk, catat pelunasan/cicilan kasbon (`POST /sales/:id/settle-kasbon`), dan pembatalan transaksi atomik (`POST /sales/:id/void`, khusus `OWNER`).

### 3.4 Shift Kasir & Z-Report (`/shifts`)
- Buka shift dengan modal awal laci (`openingFloat`) dan catatan.
- Pantau kas sistem real-time: `Modal Awal + Tunai POS + Cicilan Kasbon Tunai - Pengeluaran Tunai Shift`.
- Tutup shift dengan input uang fisik laci untuk menyimpan `discrepancy` dan rincian `qrisTotal`, `transferTotal`, `kasbonTotal`, `cashExpenseTotal`, `voidTotal`.

### 3.5 Inventaris, Opname & Kartu Stok (`/products`)
- Atribut lengkap: nama, SKU unik aktif, barcode, satuan (`unit`), kategori, harga jual, harga modal (HPP) + kalkulasi margin %, stok, dan batas stok minimum.
- Restok cepat 1-klik, **Stok Opname / Koreksi** (`STOCK_OPNAME` / `ADJUSTMENT`), dan drawer **Kartu Mutasi Stok** yang merekam seluruh riwayat `SALE`, `VOID_RESTORE`, `RESTOCK`, `STOCK_OPNAME`, `ADJUSTMENT`.

### 3.6 Pelanggan CRM & Buku Kasbon (`/customers`)
- Direktori pelanggan dengan normalisasi nomor HP Indonesia (`08...` -> `628...`), saldo `kasbonBalance`, dan total belanja.
- Segmentasi otomatis: **VIP** (`>= Rp 2.000.000`) dan **Loyal** (`>= Rp 500.000`).
- Filter `"Ada Kasbon"`, tombol tagih 1-klik via WhatsApp, dan proteksi hapus saat masih ada piutang belum lunas.

### 3.7 Pengeluaran Operasional (`/expenses`)
- Pencatatan biaya operasional harian dalam 5 kategori (`BAHAN_BAKU`, `OPERASIONAL`, `GAJI`, `UTILITAS`, `LAINNYA`) dan sumber dana (`CASH`, `QRIS`, `TRANSFER`).
- Pengeluaran `CASH` otomatis tertaut ke shift kasir yang sedang terbuka dan mengurangi laba bersih estimasi pada proyeksi harian WIB.

### 3.8 Dashboard Eksekutif & AI COO (`/dashboard`, `/insights`)
- 4 KPI operasional utama: Omset Hari Ini (WIB), Laba Bersih Estimasi (jujur tanpa clamping negatif ke nol), Piutang Kasbon Aktif, dan Peringatan Stok.
- Grafik tren pendapatan interaktif `7H / 14H / 30H` dengan mode toggle **Tabel Data** untuk aksesibilitas.
- Panel **Tindakan Segera** menampilkan status shift aktif dan daftar kasbon jatuh tempo.
- Modul **Ringkasan AI COO** (`/insights`) dengan tabel kecepatan produk 30 hari (`ProductVelocityDaily`), arsip briefing tersimpan, dan checklist eksekusi (`PENDING` / `COMPLETED` / `DISMISSED`) yang persisten di PostgreSQL.

### 3.9 Pengaturan, Dual-Theme & Diagnostik (`/settings`)
- Tab **Profil & Struk**, **Tim & Kasir** (khusus `OWNER`), dan **Tampilan & Sistem**.
- Pengalih tema **Dark Mode & Light Mode** terverifikasi WCAG 2.2 AA.
- Cek kesehatan server langsung (`/health`) dan tombol **Bangun Ulang Proyeksi Data** (`POST /dashboard/projections/rebuild`).

---

## 4. Kebutuhan Non-Fungsional

1. **Akurasi Zona Waktu:** Seluruh batas hari laporan, filter riwayat, dan jadwal briefing menggunakan `Asia/Jakarta` (WIB, UTC+7).
2. **Keamanan & Isolasi:** Zero cross-tenant leakage lewat `FORCE ROW LEVEL SECURITY`, rate limiting autentikasi, cookie `HttpOnly`, dan validasi Zod ketat di batas API.
3. **Aksesibilitas & Mobile-First:** Kontras WCAG 2.2 AA pada Dark & Light mode, target sentuh mobile minimal `44x44px`, navigasi bottom bar mobile, reflow tabel menjadi tumpukan kartu di `< 768px`, dan dukungan `prefers-reduced-motion`.
4. **Kejujuran Antarmuka:** Tidak ada fitur simulasi (`setTimeout`/`Math.random()` palsu), error server ditampilkan lewat `ErrorState` dengan tombol coba lagi, dan data pratinjau landing page diberi label `Data Contoh`.

---

## 5. Roadmap Pengembangan Lanjutan

- Integrasi QRIS dinamis otomatis (Midtrans / Xendit) dengan webhook idempoten.
- Koneksi langsung printer thermal Bluetooth (ESC/POS via Web Bluetooth API).
- Dukungan multi-cabang dan transfer stok antar gudang dalam satu organisasi.
- Ekspor laporan laba rugi bulanan format PDF/XLSX standar SAK EMKM.
