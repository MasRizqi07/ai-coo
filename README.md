# AI COO: Sistem Operasional, Kasir POS, dan Penasihat Bisnis UMKM Indonesia

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11.0-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_RLS-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis & BullMQ](https://img.shields.io/badge/BullMQ-5.79_/_Redis_7-DC382D?logo=redis&logoColor=white)](https://bullmq.io/)
[![Turborepo](https://img.shields.io/badge/Turborepo-2.9-EF4444?logo=turborepo&logoColor=white)](https://turbo.build/)

**AI COO** adalah platform operasional full-stack untuk Usaha Mikro, Kecil, dan Menengah (UMKM) di Indonesia yang menyatukan **Kasir POS**, **Shift Kasir & Z-Report**, **Kartu Mutasi Stok & Opname**, **Buku Kasbon Pelanggan**, **Pengeluaran Operasional (OpEx)**, **Proyeksi Laporan WIB (CQRS)**, serta **Briefing Harian AI** dalam satu monorepo TypeScript berarsitektur Clean Architecture dan isolasi multi-tenant PostgreSQL Row-Level Security (RLS).

<p align="center">
  <img src="./docs/screenshots/04-dashboard-dark.png" alt="AI COO Dashboard Dark Mode" width="49%" />
  <img src="./docs/screenshots/05-dashboard-light.png" alt="AI COO Dashboard Light Mode" width="49%" />
</p>
<p align="center">
  <sub><strong>Nusantara Ledger Dual-Theme (WCAG 2.2 AA):</strong> Tema gelap untuk shift malam dan tema terang untuk kasir siang hari.</sub>
</p>

---

## Indeks Dokumentasi

| Dokumen | Cakupan |
| :--- | :--- |
| [PRD.md](./PRD.md) | Visi produk, persona UMKM, kebutuhan fungsional & non-fungsional, dan roadmap. |
| [Architecture.md](./Architecture.md) | Arsitektur Clean Architecture, isolasi multi-tenant RLS, skema 17 tabel ERD, CQRS read models, dan topologi produksi. |
| [DESIGN.md](./DESIGN.md) | Arah visual Nusantara Ledger, Design Dials, token warna Dark + Light terverifikasi WCAG 2.2 AA, tipografi, dan aturan print thermal. |
| [Design_System.md](./Design_System.md) | Referensi teknis komponen UI (`Button`, `Modal`, `Drawer`, `ErrorState`, `ThemeToggle`, `Badge`, `Sidebar`, `MobileBottomNav`). |
| [docs/API.md](./docs/API.md) | Referensi endpoint REST API lengkap, RBAC per rute, rate limiting, dan format respons error. |
| [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) | Panduan Docker Compose, migrasi Prisma, penerapan RLS non-superuser, variabel environment, dan checklist produksi. |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Aturan pengembangan monorepo, sinkronisasi kontrak 5-lapis, konvensi kode, dan gerbang verifikasi. |
| [SECURITY.md](./SECURITY.md) | Model keamanan multi-tenant RLS, autentikasi JWT + HttpOnly cookie, proteksi CSV injection, dan kebijakan pelaporan celah. |
| [apps/api/README.md](./apps/api/README.md) | Panduan teknis backend NestJS 11, struktur modul DDD, BullMQ worker, dan pengujian Jest/Supertest. |
| [apps/web/README.md](./apps/web/README.md) | Panduan teknis frontend Next.js 15 App Router, Server Actions, tema, aksesibilitas, dan pengujian Vitest. |

---

## Galeri Tampilan Aplikasi (Live Screenshots)

Seluruh gambar di bawah diambil langsung dari aplikasi produksi lokal (`1440x900` Desktop & `375x812` Mobile) dengan data operasional nyata.

### 1. Halaman Publik & Autentikasi

| Landing Page (Dark Mode) | Landing Page (Light Mode) |
| :---: | :---: |
| ![Landing Dark](./docs/screenshots/01-landing-dark.png) | ![Landing Light](./docs/screenshots/02-landing-light.png) |

| Halaman Login (Split Layout) | Kasir POS Mobile (375px + Bottom Nav) |
| :---: | :---: |
| ![Login Dark](./docs/screenshots/03-login-dark.png) | <img src="./docs/screenshots/14-mobile-pos-375.png" alt="POS Mobile 375px" width="260" /> |

### 2. Kasir POS, Riwayat Transaksi, & Shift Z-Report

| Kasir POS (Barcode, Diskon, Keranjang) | Riwayat Transaksi & Detail Drawer (Kasbon / Void) |
| :---: | :---: |
| ![POS Cashier](./docs/screenshots/06-pos-cashier-dark.png) | ![Sales History](./docs/screenshots/07-sales-history-dark.png) |

| Shift Kasir & Z-Report Laci Uang | Pengeluaran Operasional (OpEx) |
| :---: | :---: |
| ![Cashier Shifts](./docs/screenshots/08-shifts-zreport-dark.png) | ![Expenses OpEx](./docs/screenshots/11-expenses-opex-dark.png) |

### 3. Inventaris, Pelanggan Kasbon, AI Briefing, & Manajemen Tim

| Produk, Margin HPP, Opname & Kartu Stok | Pelanggan CRM & Buku Kasbon |
| :---: | :---: |
| ![Products Inventory](./docs/screenshots/09-products-inventory-dark.png) | ![Customers Kasbon](./docs/screenshots/10-customers-kasbon-dark.png) |

| Ringkasan AI COO & Kecepatan Produk 30 Hari | Pengaturan Toko, Tim & Kasir, & Diagnostik |
| :---: | :---: |
| ![AI Insights](./docs/screenshots/12-ai-insights-dark.png) | ![Settings Team](./docs/screenshots/13-settings-team-dark.png) |

---

## Fitur Utama

1. **Kasir POS Berkecepatan Tinggi (`/sales`)**
   - Pencarian produk instan dan scan barcode/SKU dengan tombol `Enter` langsung masuk keranjang.
   - Pintasan keyboard (`F2` fokus pencarian, `Ctrl+Enter` buka pembayaran), diskon Rupiah, dan fitur **Tahan Pesanan** (park/resume order).
   - Mendukung **Tunai (`CASH`)** dengan validasi kurang bayar & tombol pecahan cepat, **QRIS**, **Transfer**, dan **Kasbon (`KASBON`)** yang wajib terhubung ke pelanggan CRM beserta tanggal jatuh tempo.
   - Struk digital dengan cetak thermal `@media print` (`58mm`/`80mm`) dan tombol **Kirim WhatsApp** otomatis.
2. **Shift Kasir & Rekonsiliasi Z-Report (`/shifts`)**
   - Pencatatan modal awal laci, akumulasi tunai penjualan dan cicilan kasbon non-void, serta pengurangan otomatis dari pengeluaran tunai shift.
   - Menghitung `expectedCash` dan `discrepancy` saat tutup shift, lengkap dengan rincian non-tunai (`qrisTotal`, `transferTotal`, `kasbonTotal`, `voidTotal`).
3. **Riwayat Transaksi, Cicilan Kasbon & Void Atomik (`/sales/history`)**
   - Filter rentang waktu berbasis zona **WIB (`Asia/Jakarta`)**, metode pembayaran, dan status.
   - Pelunasan kasbon bertahap (`PARTIAL` -> `PAID`) dengan row-level lock (`SELECT ... FOR UPDATE`) dan keterkaitan shift aktif.
   - Pembatalan transaksi (**Void**, khusus `OWNER`) yang secara atomik mengembalikan stok, mencatat mutasi `VOID_RESTORE`, membatalkan pembayaran kasbon terkait lintas hari, memperbarui proyeksi, dan menulis `AuditLog`.
   - Ekspor CSV berstandar RFC 4180 dengan proteksi formula injection (`=`, `+`, `-`, `@`).
4. **Inventaris, Stok Opname & Buku Mutasi (`/products`)**
   - Pengurangan stok kondisional atomik (`stockQuantity >= qty`) mencegah stok minus saat transaksi bersamaan.
   - Pelacakan harga modal (HPP), margin persen, satuan (`unit`), `sku` unik aktif, `barcode`, restok 1-klik, **Stok Opname / Penyesuaian**, dan drawer **Kartu Mutasi Stok** (`inventory_movements`).
5. **Pelanggan CRM & Buku Kasbon (`/customers`)**
   - Segmentasi otomatis **VIP** (`>= Rp 2.000.000`) dan **Loyal** (`>= Rp 500.000`), filter `"Ada Kasbon"`, pengingat tagihan 1-klik via WhatsApp, dan proteksi hapus saat masih memiliki piutang aktif.
6. **Pengeluaran Operasional (`/expenses`)**
   - Pencatatan biaya harian (`BAHAN_BAKU`, `OPERASIONAL`, `GAJI`, `UTILITAS`, `LAINNYA`) yang langsung mengurangi proyeksi laba bersih dan kas laci shift bila dibayar tunai.
7. **Briefing Harian AI COO (`/insights`)**
   - Cache-first (`Redis -> PostgreSQL -> Deterministik`) sehingga `GET /ai-insights/latest` tidak pernah memblokir request dengan panggilan OpenAI sinkron.
   - Penjadwalan otomatis BullMQ pukul `06:00 WIB` per tenant, kuota & cooldown manual, grounding `targetId` ke produk/pelanggan nyata, serta checklist status tindakan (`PENDING`, `COMPLETED`, `DISMISSED`) yang tersimpan di server.
8. **Pengaturan, Manajemen Tim & Proyeksi CQRS (`/settings`)**
   - Konfigurasi profil toko, footer struk, pajak POS (`taxRatePct`), default stok minimum, dan limit kasbon.
   - CRUD akun kasir (`STAFF`/`OWNER`), aktivasi/nonaktivasi akun, dan reset kata sandi.
   - Diagnostik kesehatan layanan langsung (`/health` PostgreSQL & Redis) serta tombol **Bangun Ulang Proyeksi Data** (`POST /dashboard/projections/rebuild`).

---

## Arsitektur Sistem Ringkas

```mermaid
flowchart TD
    User["Browser / Tablet Kasir / Mobile"] --> Web["Next.js 15 App Router (apps/web :3000)"]
    Web --> Actions["Server Actions + HttpOnly Cookie JWT"]
    Actions --> Api["NestJS 11 API (apps/api :3001)"]
    Api --> Guards["RateLimitGuard + JwtAuthGuard + RolesGuard + TenantInterceptor"]
    Guards --> UseCases["Clean Architecture Use Cases & Services"]
    UseCases --> Prisma["PrismaService (withTenantTransaction / withAuthTransaction)"]
    Prisma --> PG[("PostgreSQL 16 (16 Tenant Tables + FORCE RLS)")]
    UseCases --> Redis[("Redis 7 (Cache, Rate Limit, BullMQ)")]
    Scheduler["BullMQ Scheduler (06:00 WIB)"] --> Redis
    Redis --> Worker["AI Insights Worker"]
    Worker --> OpenAI["OpenAI Structured JSON / Deterministic Fallback"]
```

---

## Matriks Akses Peran (RBAC)

| Modul / Aksi | `OWNER` | `STAFF` |
| :--- | :---: | :---: |
| Ringkasan Dashboard (`/dashboard`) & Grafik Arus Kas | Ya | Dialihkan ke `/sales` |
| Kasir POS (`/sales`), Cetak Struk, Pelunasan Kasbon | Ya | Ya |
| Buka & Tutup Shift Milik Sendiri (`/shifts`) | Ya | Ya |
| Riwayat Seluruh Z-Report Shift & Tutup Shift Staf Lain | Ya | Tidak |
| Tambah / Edit / Restok / Opname / Hapus Produk | Ya | Hanya Lihat & Kartu Stok |
| Tambah / Edit Pelanggan | Ya | Ya |
| Hapus Pelanggan | Ya | Tidak |
| Pembatalan Transaksi / Void (`/sales/:id/void`) | Ya | Tidak |
| Catat Pengeluaran Harian (`/expenses`) | Ya | Ya |
| Hapus Pengeluaran | Ya | Tidak |
| Briefing & Arsip AI (`/insights`) | Ya | Dialihkan ke `/sales` |
| Ubah Profil Toko, Manajemen Tim & Rebuild Proyeksi (`/settings`) | Ya | Hanya Lihat & Tema |

---

## Panduan Menjalankan Lokal (Quick Start)

### Prasyarat
- **Node.js** `>= 20.x`
- **pnpm** `>= 9.x`
- **Docker Desktop** (PostgreSQL 16 & Redis 7)

### 1. Instalasi & Infrastruktur Docker
```bash
git clone <repository-url> ai-coo
cd ai-coo
pnpm install
docker compose up -d
```

### 2. Konfigurasi Environment
Salin `.env.example` menjadi `.env` di root proyek:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/aicoo?schema=public"
REDIS_URL="redis://localhost:6379"
REDIS_HOST="127.0.0.1"
REDIS_PORT=6379
JWT_SECRET="ganti-dengan-secret-minimal-32-karakter-di-produksi"
NEXT_PUBLIC_API_URL="http://localhost:3001"
CORS_ORIGIN="http://localhost:3000"
# Opsional: tanpa kunci ini, modul AI menggunakan fallback deterministik terpersisten
OPENAI_API_KEY=""
```

### 3. Migrasi Database, Penerapan RLS & Seed Data Demo
```bash
# Bangun Prisma Client & seluruh shared packages
pnpm --filter @ai-coo/database build
pnpm --filter @ai-coo/shared-types build
pnpm --filter @ai-coo/validation build

# Jalankan 4 migrasi skema (termasuk tabel baru & constraint)
pnpm --filter @ai-coo/database migrate:deploy

# Terapkan kebijakan FORCE ROW LEVEL SECURITY pada 16 tabel tenant
docker exec -i aicoo-postgres psql -U postgres -d aicoo < packages/database/prisma/rls.sql

# Isi data demo idempoten (Warkop Nusantara)
pnpm --filter @ai-coo/database db:seed
```

### 4. Jalankan Aplikasi
```bash
# Mode development (API :3001 + Web :3000 paralel via Turborepo)
pnpm dev
```

Akses lokal:
- **Aplikasi Web**: `http://localhost:3000`
- **Backend API**: `http://localhost:3001`
- **Swagger OpenAPI**: `http://localhost:3001/api/docs`

### Akun Demo Hasil Seed (`Warkop Nusantara`)
| Peran | Email | Kata Sandi |
| :--- | :--- | :--- |
| **Pemilik (`OWNER`)** | `owner@warkopnusantara.id` | `Password123!` |
| **Kasir (`STAFF`)** | `kasir@warkopnusantara.id` | `Password123!` |

---

## Pengujian & Verifikasi Kualitas

Seluruh perintah dijalankan dari root monorepo:

```bash
# Typecheck ketat di 8 package workspace
pnpm typecheck

# Linting ESLint 9 Flat Config di seluruh monorepo
pnpm lint

# Unit & Component tests (Backend Jest + Frontend Vitest)
pnpm test

# Real-DB E2E & verifikasi PostgreSQL RLS non-superuser (memerlukan Docker aktif)
pnpm --filter @ai-coo/api test:e2e

# Production build seluruh monorepo (NestJS + Next.js 15)
pnpm build
```

Cakupan suite terverifikasi:
- **Backend Unit Tests (`@ai-coo/api`, Jest):** 16 test suites, 51 tests (Domain entities, WIB date math, RBAC `RolesGuard`, Auth, Sales atomicity/void/underpayment, Shifts Z-Report, Expenses, Team, AI Analytics & Fallback).
- **Backend Real-DB E2E (`@ai-coo/api`, Supertest + PostgreSQL 16):** 4 test suites, 11 tests (termasuk isolasi cross-tenant RLS menggunakan role `NOSUPERUSER NOBYPASSRLS`, strict JWT claims, soft delete, dan health check).
- **Frontend Component & Utility Tests (`@ai-coo/web`, Vitest + RTL):** 7 test files, 13 tests (`Modal` focus retention & `Escape`, `ThemeToggle`, `ErrorState`, `PaymentModal` cash/kasbon guards, CSV formula-injection neutralization, API client error parsing).

---

## Struktur Monorepo

```text
ai-coo/
├── apps/
│   ├── api/                 # NestJS 11 Clean Architecture Backend + BullMQ
│   └── web/                 # Next.js 15 App Router Frontend + Tailwind v4
├── packages/
│   ├── database/            # Prisma 5.22 Schema, 4 Migrations, RLS SQL, Seed
│   ├── shared-types/        # Canonical camelCase Enums, Interfaces, DTOs
│   ├── validation/          # Shared Zod Schemas (API + Web)
│   ├── security/            # Helmet & CORS security presets
│   ├── logger/              # Structured Pino logger
│   └── eslint-config/       # Shared ESLint 9 Flat Config
├── docs/
│   ├── screenshots/         # 14 Live Screenshots (Dark, Light, Mobile 375px)
│   ├── API.md               # Referensi Endpoint REST API & RBAC
│   └── DEPLOYMENT.md        # Panduan Deployment & Operasional Produksi
├── .agents/skills/          # 5 Project-Local Engineering Guardrail Skills
├── DESIGN.md                # Unified Design System (Nusantara Ledger)
├── Design_System.md         # Component API & Accessibility Standards
├── Architecture.md          # Enterprise & CQRS Architecture Spec
├── PRD.md                   # Product Requirements Document
├── CONTRIBUTING.md          # Panduan Kontribusi & Sinkronisasi Kontrak
├── SECURITY.md              # Kebijakan Keamanan & Multi-Tenant Isolation
└── docker-compose.yml       # PostgreSQL 16 + Redis 7 Local Stack
```

---

## Lisensi

Hak Cipta &copy; 2026 AI COO Platform. Seluruh hak cipta dilindungi undang-undang.
