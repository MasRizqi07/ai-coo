# DESIGN.md - AI COO ("Nusantara Ledger")

Dokumen ini menjadi sumber kebenaran tunggal untuk sistem desain antarmuka **AI COO** (sistem operasional, kasir POS, manajemen stok, kasbon, shift kasir, dan penasihat bisnis berbasis data untuk UMKM Indonesia).

---

## 1. Arah Visual & Karakter ("Nusantara Ledger")
- **Konsep:** Buku kas modern yang tegas, hangat, dan presisi. Menghindari tampilan SaaS AI generik (ungu neon, glassmorphism bertumpuk, glow orb, teks marketing kosong).
- **Komitmen Dual Theme:**
  - **Dark Mode (`[data-theme="dark"]`, default):** Permukaan obsidian slate pekat (`#090C12` -> `#111622` -> `#182032`) dengan aksen amber tembaga (`#F59E0B`) untuk aksi utama dan garis tipis yang tenang. Nyaman dipakai di kasir saat shift sore/malam.
  - **Light Mode (`[data-theme="light"]`):** Kertas kas hangat (`#FAF8F5` -> `#FFFFFF` -> `#F3F0EA`) dengan teks slate pekat (`#0F172A`) dan aksen amber bakar (`#B45309`) yang tajam di bawah lampu toko atau sinar matahari siang.
- **Anchor Identitas:** Keterbacaan angka Rupiah berbasis `tabular-nums` dan font monospace (`IBM Plex Mono`), struktur kartu tegas tanpa `backdrop-blur` berlebihan, serta satu aksen amber hangat sebagai fokus aksi utama.

---

## 2. Design Dials
| Dial | Setting | Implementasi |
| --- | --- | --- |
| `DESIGN_VARIANCE` | `3` (terstruktur & fungsional) | Workspace operasional memakai grid fungsional yang stabil dan dapat diprediksi. Landing page memakai komposisi asimetris terkendali (`60/40`, `2fr/1fr`). |
| `MOTION_INTENSITY` | `2` (tenang & fungsional) | Transisi mikro `150ms-200ms` pada modal, drawer, dan state interaksi. Tidak ada `animate-ping` atau `animate-bounce` dekoratif. Menghormati `@media (prefers-reduced-motion: reduce)`. |
| `VISUAL_DENSITY` | `3` (operasional padat namun bernapas) | POS dan tabel transaksi padat agar kasir cepat bekerja, namun setiap target sentuh di layar mobile minimal `44x44px`. |

---

## 3. Token Warna Terverifikasi (WCAG 2.2 AA)
Semua pasangan warna teks (target `>= 4.5:1`) dan batas kontrol non-teks (target `>= 3.0:1`) telah diverifikasi secara matematis.

### Dark Theme (`[data-theme="dark"]`, default)
| Token CSS | Hex | Kegunaan | Rasio Kontras Terverifikasi |
| --- | --- | --- | --- |
| `--bg-canvas` | `#090C12` | Latar utama halaman | Basis |
| `--bg-surface` | `#111622` | Kartu, sidebar, panel utama | Basis permukaan |
| `--bg-elevated` | `#182032` | Input, baris aktif, modal header | Basis elevasi |
| `--text-primary` | `#F4F5F7` | Judul, nilai KPI, teks utama | `17.94:1` pada canvas, `16.45:1` pada surface |
| `--text-secondary` | `#C8D0DC` | Subjudul, label kolom, isi paragraf | `12.59:1` pada canvas, `11.54:1` pada surface |
| `--text-muted` | `#9AA5B8` | Timestamp, metadata, placeholder | `7.27:1` pada canvas, `6.66:1` pada surface |
| `--accent-primary` | `#F59E0B` | Tombol utama, highlight aktif | `9.11:1` dengan `--accent-fg: #090C12` |
| `--accent-text` | `#FBBF24` | Tautan/angka sorotan di permukaan gelap | `11.16:1` pada surface |
| `--status-success` | `#34D399` | Lunas, laba positif, shift aktif | `9.40:1` pada surface |
| `--status-danger` | `#FB7185` | Void, stok habis, selisih minus, error | `6.72:1` pada surface |
| `--border-subtle` | `#242D40` | Garis pemisah kartu & tabel | Garis struktural |
| `--border-control` | `#64748B` | Batas input, tombol outline, checkbox | `3.80:1` pada surface (`>= 3.0`) |
| `--focus-ring` | `#F59E0B` | Indikator fokus keyboard (`focus-visible`) | `8.42:1` pada surface |

### Light Theme (`[data-theme="light"]`)
| Token CSS | Hex | Kegunaan | Rasio Kontras Terverifikasi |
| --- | --- | --- | --- |
| `--bg-canvas` | `#FAF8F5` | Latar utama halaman (kertas hangat) | Basis |
| `--bg-surface` | `#FFFFFF` | Kartu, sidebar, modal | Basis permukaan |
| `--bg-elevated` | `#F3F0EA` | Input, tab tidak aktif, header tabel | Basis elevasi |
| `--text-primary` | `#0F172A` | Judul, nilai KPI, teks utama | `16.84:1` pada canvas, `17.85:1` pada surface |
| `--text-secondary` | `#334155` | Subjudul, isi paragraf | `9.77:1` pada canvas, `10.35:1` pada surface |
| `--text-muted` | `#526074` | Timestamp, metadata, placeholder | `6.39:1` pada canvas, `6.77:1` pada surface |
| `--accent-primary` | `#B45309` | Tombol utama, highlight aktif | `5.02:1` dengan `--accent-fg: #FFFFFF` |
| `--accent-text` | `#B45309` | Tautan/angka sorotan di permukaan terang | `5.02:1` pada surface, `4.74:1` pada canvas |
| `--status-success` | `#047857` | Lunas, laba positif, shift aktif | `5.17:1` pada canvas, `5.48:1` pada surface |
| `--status-danger` | `#BE123C` | Void, stok habis, selisih minus, error | `5.93:1` pada canvas, `6.29:1` pada surface |
| `--border-subtle` | `#E2DDD5` | Garis pemisah kartu & tabel | Garis struktural |
| `--border-control` | `#64748B` | Batas input, tombol outline, checkbox | `4.76:1` pada surface (`>= 3.0`) |
| `--focus-ring` | `#B45309` | Indikator fokus keyboard (`focus-visible`) | `5.02:1` pada surface |

---

## 4. Tipografi & Rasional (R-31)
Dimuat melalui `next/font/google` di `apps/web/src/app/layout.tsx`:
- **Display / Headings:** `Plus Jakarta Sans` (`--font-display`, bobot `600`, `700`, `800`). Geometris ramah namun tegas, lahir dari ekosistem desain Indonesia, terbaca jelas pada heading 20px-48px.
- **Body / UI:** `Source Sans 3` (`--font-body`, bobot `400`, `500`, `600`, `700`). Dirancang untuk antarmuka padat data; membedakan karakter `I`, `l`, `1` dan menjaga kenyamanan baca tabel panjang.
- **Angka / Struk / SKU / Monospace:** `IBM Plex Mono` (`--font-mono`, bobot `400`, `500`, `600`). Selalu dipasangkan dengan `tabular-nums` pada angka Rupiah, kode struk, SKU, dan rekonsiliasi shift agar kolom angka rata vertikal.

---

## 5. Aturan Aksesibilitas, Navigasi Mobile & Cetak Struk
1. **Satu `<h1>` per halaman:** Topbar shell tidak memakai `<h1>`; setiap halaman memiliki satu judul `<h1>` yang jelas.
2. **Tanpa elemen interaktif bersarang:** Jangan pernah menulis `<Link><Button>...</Button></Link>`. Gunakan `<Link className={buttonVariants(...)}>`.
3. **Keyboard & Focus Management:**
   - Semua kontrol interaktif menggunakan `<button>` atau `<a>`, bukan `<div onClick>` atau `<tr onClick>` tanpa dukungan keyboard.
   - `Modal` dan `Drawer` wajib memasang `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus trap (`Tab` / `Shift+Tab`), penutupan tombol `Escape`, serta mengembalikan fokus ke pemicu saat ditutup.
4. **Target Sentuh & Navigasi Mobile:**
   - Target tombol, tab, dan input minimal `44x44px` di viewport mobile (`< 640px`).
   - Workspace menggunakan `h-dvh` (bukan `h-screen`) dan menyertakan bottom navigation mobile (4 tautan utama + 1 tombol `Menu` berlabel) dengan `pb-[env(safe-area-inset-bottom)]`.
   - Tabel operasional berganti menjadi tumpukan kartu rapi di layar `< 768px` tanpa pemotongan konten.
5. **Cetak Struk Thermal (`@media print`):**
   - Shell navigasi, modal backdrop, dan tombol aksi diberi `print:hidden`.
   - Area `.receipt-printable` dicetak hitam di atas putih dengan lebar optimal `58mm`-`80mm` dan font monospace.
6. **Kejujuran Data & Copywriting:**
   - Nol tanda hubung panjang em dash (`—`) di seluruh copy UI.
   - Seluruh layar operasional memakai Bahasa Indonesia yang konsisten, langsung, dan bebas buzzword kosong.
   - Data contoh di landing page diberi label eksplisit `Data Contoh`.
   - Kegagalan API menampilkan komponen `ErrorState` dengan tombol coba lagi, tidak menyamarkan error menjadi state kosong.
