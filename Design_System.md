# Design System & Component Reference: AI COO ("Nusantara Ledger")

Dokumen ini menjadi referensi teknis implementasi komponen UI, utilitas token, dan standar aksesibilitas pada `apps/web`. Untuk filosofi visual, Design Dials, dan tabel rasio kontras WCAG 2.2 AA lengkap, rujuk [DESIGN.md](./DESIGN.md).

---

## 1. Dual-Theme Token Architecture

Token warna didefinisikan pada `:root, [data-theme="dark"]` (default) dan `[data-theme="light"]` di [apps/web/src/app/globals.css](./apps/web/src/app/globals.css), lalu dipetakan ke utilitas Tailwind v4 `@theme`:

| Utilitas Tailwind | Variabel CSS | Dark (`#090C12`) | Light (`#FAF8F5`) | Fungsi |
| :--- | :--- | :--- | :--- | :--- |
| `bg-canvas` | `--bg-canvas` | `#090C12` | `#FAF8F5` | Latar kanvas utama halaman |
| `bg-surface` | `--bg-surface` | `#111622` | `#FFFFFF` | Kartu, sidebar, modal, drawer |
| `bg-elevated` | `--bg-elevated` | `#182032` | `#F3F0EA` | Input, header tabel, baris sekunder |
| `text-ink` | `--text-primary` | `#F4F5F7` | `#0F172A` | Judul, angka KPI, teks utama |
| `text-ink-secondary` | `--text-secondary` | `#C8D0DC` | `#334155` | Paragraf, subjudul, label kolom |
| `text-ink-muted` | `--text-muted` | `#9AA5B8` | `#526074` | Timestamp, metadata, placeholder |
| `bg-accent` / `text-accent-fg` | `--accent-primary` / `--accent-fg` | `#F59E0B` / `#090C12` | `#B45309` / `#FFFFFF` | Tombol utama & status aktif |
| `text-accent-text` | `--accent-text` | `#FBBF24` | `#B45309` | Angka harga & tautan sorotan |
| `text-success` | `--status-success` | `#34D399` | `#047857` | Lunas, laba positif, shift terbuka |
| `text-danger` | `--status-danger` | `#FB7185` | `#BE123C` | Void, stok habis, selisih minus, error |
| `border-line` | `--border-subtle` | `#242D40` | `#E2DDD5` | Garis pemisah struktural |
| `border-line-control` | `--border-control` | `#64748B` | `#64748B` | Batas input, tombol outline, select (`>= 3.0:1`) |
| `ring-ring` | `--focus-ring` | `#F59E0B` | `#B45309` | Cincin fokus keyboard (`focus-visible`) |

### Pencegahan FOUC (Flash of Unstyled Content)
[apps/web/src/app/layout.tsx](./apps/web/src/app/layout.tsx) menjalankan skrip sinkron ringan di `<head>` untuk membaca `localStorage['ai-coo-theme']` dan langsung menetapkan `document.documentElement.dataset.theme` sebelum paint pertama.

---

## 2. Tipografi

Dimuat melalui `next/font/google`:
- **Display (`--font-display`):** `Plus Jakarta Sans` (`600`, `700`, `800`) untuk seluruh `h1`-`h4` dan brand mark.
- **Body (`--font-body`):** `Source Sans 3` (`400`, `500`, `600`, `700`) untuk antarmuka, tabel, dan formulir.
- **Monospace (`--font-mono`):** `IBM Plex Mono` (`400`, `500`, `600`) dipadukan dengan kelas `.tabular-nums` untuk seluruh nominal Rupiah, kode struk, SKU, barcode, dan angka Z-Report.

---

## 3. Referensi Komponen UI (`apps/web/src/components/ui/`)

| Komponen | File | Fitur & Jaminan Aksesibilitas |
| :--- | :--- | :--- |
| **`Button` & `buttonVariants`** | [Button.tsx](./apps/web/src/components/ui/Button.tsx) | Varian `primary`, `secondary`, `outline`, `ghost`, `danger`. Ukuran `sm` tetap `min-h-[44px]` di mobile (`sm:h-9` di desktop). Mengekspor `buttonVariants()` agar `<Link>` tidak pernah membungkus `<Button>`. |
| **`Modal`** | [Modal.tsx](./apps/web/src/components/ui/Modal.tsx) | `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, focus trap `Tab`/`Shift+Tab`, `Escape` untuk tutup, focus restore saat ditutup, dan `onCloseRef` agar tidak mencuri fokus pada controlled input. |
| **`Drawer`** | [Drawer.tsx](./apps/web/src/components/ui/Drawer.tsx) | Panel geser (`right`, `left`, `bottom`) dengan focus trap, `Escape`, scroll lock, dan safe area bottom untuk mobile sheet. |
| **`ErrorState`** | [ErrorState.tsx](./apps/web/src/components/ui/ErrorState.tsx) | Surface error jujur dengan `role="alert"` dan tombol coba lagi (`onRetry` atau `router.refresh()`). |
| **`EmptyState`** | [EmptyState.tsx](./apps/web/src/components/ui/EmptyState.tsx) | State kosong dengan aksi opsional (`actionHref` memakai `<Link className={buttonVariants(...)}>`). |
| **`Input` & `Label`** | [Input.tsx](./apps/web/src/components/ui/Input.tsx), [Label.tsx](./apps/web/src/components/ui/Label.tsx) | `min-h-[44px]`, otomatis menautkan `aria-invalid` dan `aria-describedby` ke pesan error/bantuan. |
| **`Badge`** | [Badge.tsx](./apps/web/src/components/ui/Badge.tsx) | Varian `default`, `success`, `warning`, `destructive`, `info`, `vip`, `loyal`, `outline`. Menggunakan `whitespace-nowrap shrink-0` tanpa animasi kedip (`animate-ping`). |
| **`Card`** | [Card.tsx](./apps/web/src/components/ui/Card.tsx) | Permukaan solid `bg-surface border-line` tanpa `backdrop-blur` berlebihan. |
| **`ThemeToggle`** | [ThemeToggle.tsx](./apps/web/src/components/ui/ThemeToggle.tsx) | Tombol `44x44px` dengan `aria-label` dinamis yang menyinkronkan `ThemeProvider` dan Sonner `<Toaster>`. |
| **`Sidebar` & `MobileBottomNav`** | [Sidebar.tsx](./apps/web/src/components/ui/Sidebar.tsx), [MobileBottomNav.tsx](./apps/web/src/components/ui/MobileBottomNav.tsx) | Sidebar desktop collapsible (`aria-expanded`, `aria-current="page"`) + 3 grup navigasi; mobile bottom bar 4 tautan utama + tombol `Menu` berlabel dengan `pb-[env(safe-area-inset-bottom)]`. |
| **`BrandLogo`** | [BrandLogo.tsx](./apps/web/src/components/ui/BrandLogo.tsx) | Menggunakan React `useId()` untuk ID gradien SVG sehingga aman dirender berkali-kali dalam satu dokumen. |

---

## 4. Aturan Gerak, Mobile & Cetak Thermal

1. **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` di `globals.css` mematikan seluruh durasi animasi dan transisi ke `0.01ms`.
2. **Cursor Semantics:** Base layer menetapkan `cursor: pointer` pada seluruh kontrol interaktif aktif dan `cursor: not-allowed` pada kontrol `:disabled` / `[aria-disabled="true"]`.
3. **Cetak Struk Thermal (`@media print`):** Elemen navigasi dan kontrol diberi kelas `.print-hidden`, sementara `.receipt-printable` dicetak hitam pekat di atas latar putih dengan lebar `72mm` (kompatibel kertas thermal `58mm`/`80mm`).
