# `@ai-coo/api`: NestJS 11 Clean Architecture Backend

Backend REST API dan BullMQ Worker untuk **AI COO**, dibangun dengan **NestJS 11**, **Prisma 5.22**, **PostgreSQL 16 (FORCE RLS)**, **Redis 7**, dan **Zod**.

---

## Arsitektur Modul (`src/`)

```text
apps/api/src/
├── common/
│   ├── context/        # AsyncLocalStorage TenantContext ({ companyId, userId, role })
│   ├── decorators/     # @Public(), @Roles()
│   ├── domain/         # Base Entity, ValueObject, Money, IndonesianPhone
│   ├── filters/        # Global HttpExceptionFilter + Prisma error mapper (P2002/P2025/P2003)
│   ├── guards/         # RolesGuard, sliding-window RateLimitGuard
│   ├── interceptors/   # TenantInterceptor, ResponseInterceptor
│   ├── pipes/          # ZodValidationPipe (@ai-coo/validation)
│   ├── prisma/         # PrismaService (withTenantTransaction, withAuthTransaction)
│   └── utils/          # WIB (Asia/Jakarta) date boundary utilities
└── modules/
    ├── auth/           # Register, Login, /auth/me, JwtAuthGuard
    ├── companies/      # Profil usaha, pajak, struk, onboarding completion
    ├── team/           # CRUD akun staf/kasir & reset password (OWNER)
    ├── products/       # Katalog, restok, opname FOR UPDATE, inventory_movements
    ├── customers/      # CRM pelanggan & saldo kasbon
    ├── sales/          # POS atomik, settle-kasbon FOR UPDATE, void lintas hari
    ├── shifts/         # Buka/tutup shift kasir & Z-Report
    ├── expenses/       # Pengeluaran operasional harian & tautan kas shift
    ├── dashboard/      # KPI WIB, grafik tren, ProjectionRebuilderService (CQRS)
    ├── ai-insights/    # Cache-first briefing, BullMQ 06:00 WIB scheduler, action tracking
    └── health/         # /health (PostgreSQL & Redis latency probe)
```

---

## Perintah Penting

```bash
# Development watch mode (port 3001)
pnpm --filter @ai-coo/api dev

# Typecheck & Lint
pnpm --filter @ai-coo/api typecheck
pnpm --filter @ai-coo/api lint

# Unit Tests (16 suites, 51 tests)
pnpm --filter @ai-coo/api test

# Real-DB E2E & Non-Superuser RLS Tests (4 suites, 11 tests; memerlukan Docker)
pnpm --filter @ai-coo/api test:e2e

# Production Build & Run
pnpm --filter @ai-coo/api build
node apps/api/dist/main.js
```

Swagger OpenAPI tersedia di `http://localhost:3001/api/docs` saat server berjalan. Lihat [docs/API.md](../../docs/API.md) untuk daftar endpoint lengkap.
