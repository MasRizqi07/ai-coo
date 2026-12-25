# `@ai-coo/web`: Next.js 15 App Router Frontend

Aplikasi web **AI COO** menggunakan **Next.js 15.5 (App Router)**, **React 19**, **Tailwind CSS v4**, dan sistem desain **Nusantara Ledger** (Dual-Theme Dark & Light terverifikasi WCAG 2.2 AA).

---

## Struktur Rute (`src/app/`)

| Rute | Akses | Deskripsi |
| :--- | :---: | :--- |
| `/` | Publik | Landing page asimetris + pratinjau interaktif 3-tab (`Data Contoh`). |
| `/privacy`, `/terms` | Publik | Halaman Kebijakan Privasi & Syarat Layanan. |
| `/login`, `/register` | Publik | Autentikasi role-aware (`OWNER` -> `/dashboard`, `STAFF` -> `/sales`). |
| `/dashboard` | `OWNER` | KPI harian WIB, grafik `7H/14H/30H` + toggle Tabel, Tindakan Segera, AI Briefing. |
| `/sales` | `OWNER`, `STAFF` | Kasir POS cepat (`F2`, `Ctrl+Enter`), scan barcode/SKU, diskon, park order, struk thermal & WA. |
| `/sales/history` | `OWNER`, `STAFF` | Riwayat transaksi WIB, ekspor CSV aman, Drawer detail, pelunasan kasbon, Void (`OWNER`). |
| `/shifts` | `OWNER`, `STAFF` | Status shift aktif & Z-Report (riwayat seluruh shift khusus `OWNER`). |
| `/products` | `OWNER`, `STAFF` | Katalog produk, margin HPP, restok (`?restock=`), stok opname, Drawer kartu mutasi stok. |
| `/customers` | `OWNER`, `STAFF` | Direktori CRM, tier VIP/Loyal, saldo kasbon, filter `"Ada Kasbon"`, tagih WA. |
| `/expenses` | `OWNER`, `STAFF` | Pencatatan pengeluaran operasional (tautan otomatis ke kas shift untuk `CASH`). |
| `/insights` | `OWNER` | Briefing AI COO tersimpan, checklist eksekusi server-persisted, tabel kecepatan produk 30 hari. |
| `/settings` | `OWNER`, `STAFF` | Tab Profil & Struk, Tim & Kasir (`OWNER`), Tampilan & Sistem (`ThemeToggle`, `/health`, Rebuild CQRS). |

---

## Perintah Penting

```bash
# Development server (port 3000)
pnpm --filter @ai-coo/web dev

# Typecheck & Lint
pnpm --filter @ai-coo/web typecheck
pnpm --filter @ai-coo/web lint

# Component & Utility Tests (Vitest + Testing Library)
pnpm --filter @ai-coo/web test

# Production Build & Start
pnpm --filter @ai-coo/web build
pnpm --filter @ai-coo/web start
```

Referensi desain dan komponen tersedia di [DESIGN.md](../../DESIGN.md) dan [Design_System.md](../../Design_System.md).
