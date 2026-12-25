# System Architecture Document: AI COO

Dokumen ini menjelaskan arsitektur teknis menyeluruh **AI COO** (monorepo pnpm + Turborepo dengan Next.js 15 App Router, NestJS 11 Clean Architecture, Prisma 5.22, PostgreSQL 16 RLS, dan Redis 7 + BullMQ).

---

## 1. Gambaran Besar Arsitektur

AI COO dirancang di atas empat pilar arsitektur:
1. **Isolasi Multi-Tenant Berlapis (Defense-in-Depth):** Setiap query memakai filter `companyId` dari `TenantContext` (`AsyncLocalStorage`) sekaligus terikat `set_config('app.current_tenant_id', companyId, true)` secara transaction-local pada PostgreSQL 16 dengan `FORCE ROW LEVEL SECURITY` di 16 tabel tenant.
2. **Integritas Transaksi & Akuntansi Atomik:** Transaksi POS, pengurangan stok kondisional (`stockQuantity >= qty`), pelunasan kasbon (`SELECT ... FOR UPDATE`), pembatalan transaksi (void), dan rekonsiliasi shift kasir dijalankan secara atomik di dalam Prisma `$transaction`.
3. **Proyeksi Read-Model CQRS Berbasis WIB (`Asia/Jakarta`):** Penulisan transaksi secara inline memperbarui tabel ringkasan harian (`daily_sales_summaries`, `product_velocity_daily`, `daily_cashflow_summaries`), disertai mekanisme rebuild deterministik idempoten (`POST /dashboard/projections/rebuild`).
4. **Pipeline AI Cache-First & Resilien:** Endpoint baca (`GET /ai-insights/latest`) tidak pernah memblokir request dengan panggilan OpenAI sinkron. Generasi baru berjalan via scheduler BullMQ pukul `06:00 WIB` per tenant atau trigger manual berbatas rate limit, dengan fallback deterministik yang tetap disimpan di PostgreSQL.

```mermaid
flowchart TD
    Browser["Browser Desktop / Tablet Kasir / Mobile"] --> Web["Next.js 15 App Router (apps/web :3000)"]
    Web --> Actions["Server Actions + HttpOnly Cookie JWT"]
    Actions --> Api["NestJS 11 API (apps/api :3001)"]

    subgraph SecurityPipeline["Request Security Pipeline"]
        RateLimit["RateLimitGuard (Sliding Window)"]
        JwtGuard["JwtAuthGuard (Strict sub, companyId, role)"]
        RolesGuard["RolesGuard (OWNER vs STAFF)"]
        TenantInt["TenantInterceptor (AsyncLocalStorage)"]
        ZodPipe["ZodValidationPipe (@ai-coo/validation)"]
    end

    Api --> RateLimit --> JwtGuard --> RolesGuard --> TenantInt --> ZodPipe
    ZodPipe --> Domain["Domain Use Cases & Services"]
    Domain --> Prisma["PrismaService (withTenantTransaction / withAuthTransaction)"]
    Prisma --> PG[("PostgreSQL 16 (17 Tables, 16 FORCE RLS)")]

    Domain --> Redis[("Redis 7 (Cache + BullMQ Queue)")]
    Scheduler["AiInsightsScheduler (06:00 WIB Fan-Out)"] --> Redis
    Redis --> Worker["AiInsightsProcessor (BullMQ Worker)"]
    Worker --> OpenAI["OpenAI Structured JSON / Deterministic Rules"]
    Worker --> PG
```

---

## 2. Struktur Monorepo & Grafik Dependensi

```text
ai-coo/
├── apps/
│   ├── api/                 # NestJS 11 Clean Architecture Backend
│   │   ├── src/common/      # TenantContext, PrismaService, Guards, Filters, WIB Utils
│   │   ├── src/modules/     # auth, companies, team, products, customers, sales, shifts, expenses, dashboard, ai-insights, health
│   │   └── test/            # Real-DB E2E & Non-Superuser RLS Isolation Tests
│   └── web/                 # Next.js 15 App Router Frontend
│       └── src/
│           ├── app/         # (auth), (dashboard), actions, privacy, terms, page.tsx
│           ├── components/  # Nusantara Ledger UI Primitives & Domain Components
│           └── lib/         # fetchApi client, currency/WIB/CSV helpers
├── packages/
│   ├── database/            # Prisma schema, 4 SQL migrations, rls.sql, seed.cjs
│   ├── shared-types/        # Canonical camelCase Enums, Interfaces, DTOs
│   ├── validation/          # Shared Zod schemas (API + Web)
│   ├── security/            # Helmet & CORS presets
│   ├── logger/              # Structured Pino logger
│   └── eslint-config/       # Shared ESLint 9 Flat Config
└── docs/                    # Screenshots, API.md, DEPLOYMENT.md
```

Grafik dependensi internal:
- `@ai-coo/shared-types` dipakai oleh `@ai-coo/validation`, `@ai-coo/database`, `@ai-coo/api`, dan `@ai-coo/web`.
- `@ai-coo/validation` dipakai oleh `@ai-coo/api` dan `@ai-coo/web`.
- `@ai-coo/database`, `@ai-coo/security`, dan `@ai-coo/logger` dipakai oleh `@ai-coo/api`.

---

## 3. Isolasi Multi-Tenant & Transaction-Local RLS

Penggunaan session-scoped `set_config(..., false)` tidak aman di balik connection pooling. AI COO memaksa seluruh query tenant berjalan di dalam `PrismaService.withTenantTransaction(companyId, fn)` yang mengeksekusi:

```sql
SELECT set_config('app.current_tenant_id', $1, true);
```

Parameter ketiga `true` membatasi variabel sesi hanya pada transaksi aktif tersebut (`LOCAL`), sehingga koneksi pool tidak pernah membocorkan identitas tenant ke request lain.

Untuk bootstrap autentikasi sebelum tenant diketahui (`/auth/login`, `/auth/register`, dan cek duplikasi email pada `/team`), sistem memakai `PrismaService.withAuthTransaction('lookup' | 'register', fn)` yang membatasi kebijakan RLS tabel `users` secara sempit hanya pada transaksi tersebut.

```mermaid
sequenceDiagram
    autonumber
    actor User as Kasir / Pemilik
    participant Web as Next.js Server Action
    participant Guard as JwtAuthGuard + RolesGuard
    participant Int as TenantInterceptor
    participant Repo as Prisma Repository
    participant PG as PostgreSQL 16 (FORCE RLS)

    User->>Web: Submit transaksi / mutasi
    Web->>Guard: HTTP Request + Bearer JWT
    Guard->>Guard: Validasi token (sub, companyId, role) & RBAC
    Guard->>Int: Request terautentikasi
    Int->>Repo: TenantContext.run({ companyId, userId, role })
    Repo->>PG: BEGIN; SELECT set_config('app.current_tenant_id', companyId, true)
    Repo->>PG: Query dengan WHERE company_id = companyId
    PG-->>Repo: Hanya baris milik tenant aktif (RLS verified)
    Repo->>PG: COMMIT
    Repo-->>Web: Canonical camelCase JSON
```

---

## 4. Model Data & ERD (17 Tabel PostgreSQL)

Skema lengkap didefinisikan di [packages/database/prisma/schema.prisma](./packages/database/prisma/schema.prisma) dan diterapkan melalui 4 migrasi SQL di [packages/database/prisma/migrations/](./packages/database/prisma/migrations/).

```mermaid
erDiagram
    Company ||--o{ User : "memiliki"
    Company ||--o{ Customer : "memiliki"
    Company ||--o{ Product : "memiliki"
    Company ||--o{ Sale : "memiliki"
    Company ||--o{ CashierShift : "memiliki"
    Company ||--o{ KasbonPayment : "memiliki"
    Company ||--o{ InventoryMovement : "memiliki"
    Company ||--o{ Expense : "memiliki"
    Company ||--o{ Insight : "memiliki"
    Company ||--o{ AuditLog : "memiliki"
    Company ||--o{ DailySalesSummary : "agregasi"
    Company ||--o{ ProductVelocityDaily : "agregasi"
    Company ||--o{ DailyCashflowSummary : "agregasi"
    Company ||--o{ ProjectionCheckpoint : "checkpoint"

    Customer ||--o{ Sale : "bertransaksi"
    CashierShift ||--o{ Sale : "mencatat"
    CashierShift ||--o{ KasbonPayment : "menerima"
    CashierShift ||--o{ Expense : "mengeluarkan"
    Sale ||--|{ SaleItem : "berisi"
    Sale ||--o{ KasbonPayment : "dilunasi"
    Product ||--o{ SaleItem : "terjual"
    Product ||--o{ InventoryMovement : "mutasi"
    Product ||--o{ ProductVelocityDaily : "kecepatan"
    Insight ||--o{ InsightActionExecution : "eksekusi"
```

### Constraint & Indeks Kritis
- **Partial Unique Index SKU Aktif:** `UNIQUE ("company_id", "sku") WHERE "deleted_at" IS NULL AND "sku" IS NOT NULL` sehingga produk yang sudah dihapus lunak tidak memblokir pemakaian ulang SKU.
- **Partial Unique Index Shift Aktif:** `UNIQUE ("company_id", "user_id") WHERE "status" = 'OPEN'` menjamin satu kasir maksimal memiliki satu shift terbuka sekaligus.
- **Tenant-Scoped Checkpoints:** `projection_checkpoints` menggunakan primary key komposit `("company_id", "name")`.

---

## 5. Arsitektur CQRS Read Models & Rebuild

Setiap operasi penulisan (create sale, void sale, settle kasbon, create/delete expense) memperbarui proyeksi secara sinkron dalam transaksi yang sama:
1. **`daily_sales_summaries`:** Omset kotor/bersih, HPP, jumlah transaksi, void, dan breakdown metode pembayaran per tanggal WIB.
2. **`product_velocity_daily`:** Unit terjual, omset, dan total HPP per produk per tanggal WIB (dipakai oleh Dashboard dan AI Insights tanpa scan penuh tabel `sale_items`).
3. **`daily_cashflow_summaries`:** Arus kas masuk terealisasi (POS tunai/QRIS/transfer + pelunasan kasbon) dan pengeluaran harian (`expense_cash_out`, `expense_non_cash_out`, `net_cashflow`, `net_profit_estimate`).
4. **`projection_checkpoints`:** Mencatat waktu rebuild terakhir per tenant.

Pemilik toko dapat menjalankan rekonsiliasi penuh kapan saja melalui `POST /dashboard/projections/rebuild` ([projection-rebuilder.service.ts](./apps/api/src/modules/dashboard/projection-rebuilder.service.ts)) yang menghapus lalu memutar ulang seluruh sumber kebenaran transaksi tenant secara deterministik.

---

## 6. Pipeline AI Insights & Resiliensi

```mermaid
flowchart TD
    Get["GET /ai-insights/latest"] --> RedisHit{"Cache Redis Valid?"}
    RedisHit -- "Ya" --> ReturnCache["Kembalikan dari Redis (source: cache)"]
    RedisHit -- "Tidak" --> DbHit{"Ada di PostgreSQL?"}
    DbHit -- "Ya" --> WarmCache["Isi Redis + Kembalikan (source: database)"]
    DbHit -- "Tidak" --> DetRead["Susun Briefing Deterministik Read-Only"]

    Trigger["BullMQ 06:00 WIB / POST /ai-insights/generate"] --> Gather["Kumpulkan Metrik + ProductVelocityDaily"]
    Gather --> CallLLM{"OpenAI Structured JSON"}
    CallLLM -- "Sukses" --> Ground["Grounding targetId ke DB + Simpan ke PostgreSQL + Redis"]
    CallLLM -- "Gagal / Tanpa API Key" --> DetSave["Susun Briefing Deterministik + Simpan ke PostgreSQL + Redis"]
```

Setiap rekomendasi tindakan (`actionItems`) dapat ditandai `PENDING`, `COMPLETED`, atau `DISMISSED` melalui `PATCH /ai-insights/:insightId/actions/:actionIndex`, disimpan pada tabel `insight_action_executions`, dan langsung membatalkan cache Redis agar status terbaru konsisten lintas perangkat.

---

## 7. Arsitektur Frontend (Next.js 15 App Router)

- **Server Components (`page.tsx`):** Membaca cookie sesi `HttpOnly`, memeriksa RBAC di server (mengalihkan `STAFF` dari `/dashboard` dan `/insights` ke `/sales`), memuat data awal via [fetchApi](./apps/web/src/lib/api.ts), dan merender `ErrorState` jujur apabila API gagal.
- **Server Actions (`src/app/actions/`):** Menangani seluruh mutasi (`auth`, `companies`, `team`, `products`, `customers`, `sales`, `shifts`, `expenses`, `insights`, `dashboard`, `health`), memvalidasi angka input, dan memanggil `revalidatePath` untuk semua rute terdampak.
- **Dual-Theme & Aksesibilitas:** Skrip inisialisasi inline di [layout.tsx](./apps/web/src/app/layout.tsx) mencegah FOUC tema Dark/Light; seluruh overlay memakai `Modal` dan `Drawer` dengan focus trap, `Escape` handler, dan focus restoration.
