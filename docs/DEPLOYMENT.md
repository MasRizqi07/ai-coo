# Deployment & Operations Guide: AI COO

Panduan ini mencakup setup lokal dengan Docker Compose hingga checklist deployment produksi untuk **AI COO** (`apps/api` + `apps/web` + PostgreSQL 16 RLS + Redis 7).

---

## 1. Variabel Environment

| Variabel | Wajib | Contoh | Keterangan |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | Ya | `postgresql://aicoo_app:<pass>@db:5432/aicoo?schema=public` | Koneksi PostgreSQL 16 (di produksi gunakan role non-superuser `NOBYPASSRLS`). |
| `REDIS_URL` | Ya | `redis://redis:6379` | URL Redis untuk BullMQ worker dan cache AI insights. |
| `REDIS_HOST` | Ya | `127.0.0.1` | Host Redis untuk `GenerateInsightsUseCase`. |
| `REDIS_PORT` | Ya | `6379` | Port Redis. |
| `JWT_SECRET` | Ya | `<min 32 char random>` | Wajib diisi di `production`/`staging`; API menolak boot jika kosong. |
| `PORT` | Opsional | `3001` | Port listen NestJS API (`apps/api`). |
| `CORS_ORIGIN` | Ya | `https://app.domainanda.id` | Origin frontend yang diizinkan mengakses API. |
| `NEXT_PUBLIC_API_URL` | Ya | `https://api.domainanda.id` | Base URL API yang dipanggil oleh Next.js Server Components & Server Actions. |
| `OPENAI_API_KEY` | Opsional | `sk-proj-...` | Jika kosong, modul AI Insights otomatis memakai fallback deterministik yang tetap tersimpan di DB. |
| `NODE_ENV` | Ya | `production` | Mengaktifkan cookie `secure: true` dan fail-fast secret guard. |

---

## 2. Role Database Non-Superuser untuk Produksi (Wajib untuk RLS)

Di PostgreSQL, role `superuser` (seperti `postgres` bawaan Docker) memiliki atribut `BYPASSRLS` yang melewati kebijakan `FORCE ROW LEVEL SECURITY`.

Untuk **produksi**, pisahkan dua role:
1. **Role Migrasi (`aicoo_migrator` / `postgres`):** hanya dipakai saat menjalankan `prisma migrate deploy` dan `rls.sql`.
2. **Role Aplikasi (`aicoo_app`):** dipakai oleh `DATABASE_URL` runtime NestJS (`NOSUPERUSER NOBYPASSRLS`).

```sql
CREATE ROLE aicoo_app LOGIN PASSWORD 'ganti_password_kuat' NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO aicoo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aicoo_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO aicoo_app;
```

---

## 3. Urutan Build & Deploy Produksi

```bash
# 1. Instal dependensi dengan lockfile ketat
pnpm install --frozen-lockfile

# 2. Generate Prisma Client & build seluruh monorepo
pnpm build

# 3. Jalankan migrasi Prisma (menggunakan role migrator)
pnpm --filter @ai-coo/database migrate:deploy

# 4. Pastikan kebijakan RLS aktif & forced di 16 tabel tenant
psql "$MIGRATOR_DATABASE_URL" -f packages/database/prisma/rls.sql

# 5. Jalankan API (port 3001) & Web (port 3000)
node apps/api/dist/main.js
pnpm --filter @ai-coo/web start
```

---

## 4. Verifikasi Pasca-Deploy

1. **Cek `/health`:**
   ```bash
   curl -i https://api.domainanda.id/health
   ```
   Pastikan status HTTP `200`, `database.status = "up"`, dan `redis.status = "up"`.
2. **Verifikasi 16 Tabel Tenant RLS:**
   ```sql
   SELECT tablename, rowsecurity,
          (SELECT relforcerowsecurity FROM pg_class WHERE relname = tablename) AS forced
   FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename NOT IN ('_prisma_migrations', 'companies')
   ORDER BY tablename;
   ```
   Seluruh 16 baris wajib bernilai `rowsecurity = t` dan `forced = t`.
3. **Verifikasi Backup & Cron WIB:**
   - Jadwalkan `pg_dump` harian di luar jam sibuk (misal `03:00 WIB`).
   - Pastikan log NestJS menampilkan `Daily AI Insights scheduler registered (06:00 WIB)`.
4. **Rekonsiliasi Proyeksi CQRS (jika migrasi data historis):**
   - Login sebagai `OWNER` -> buka `/settings` -> tab **Tampilan & Sistem** -> klik **Bangun Ulang Proyeksi Data**.
