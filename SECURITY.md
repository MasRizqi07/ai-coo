# Security Policy: AI COO

## 1. Model Keamanan Arsitektur

AI COO menerapkan pendekatan keamanan berlapis (*defense-in-depth*) untuk melindungi data finansial, stok, dan pelanggan setiap UMKM:

1. **Isolasi Multi-Tenant Level Database (PostgreSQL RLS):**
   - Seluruh 16 tabel tenant mengaktifkan `ENABLE ROW LEVEL SECURITY` dan `FORCE ROW LEVEL SECURITY` ([rls.sql](./packages/database/prisma/rls.sql)).
   - Identitas tenant disuntikkan secara transaction-local (`set_config('app.current_tenant_id', companyId, true)`) melalui `PrismaService.withTenantTransaction`.
   - Seluruh query aplikasi tetap menyertakan filter eksplisit `companyId` dari `TenantContext` (`AsyncLocalStorage`).
   - Pengujian E2E ([tenant-isolation.e2e-spec.ts](./apps/api/test/tenant-isolation.e2e-spec.ts)) memverifikasi pemblokiran `SELECT`, `INSERT`, dan `UPDATE` lintas tenant memakai role `NOSUPERUSER NOBYPASSRLS`.
2. **Autentikasi, RBAC & Rate Limiting:**
   - Kata sandi di-hash menggunakan `bcrypt` (cost factor 10). Email dinormalisasi lowercase sebelum autentikasi.
   - Akun staf yang dinonaktifkan (`isActive = false`) langsung ditolak saat login.
   - `JwtAuthGuard` menolak token dengan klaim tidak lengkap (`sub`, `companyId`, `role` wajib ada).
   - `RolesGuard` membatasi rute sensitif (Dashboard, AI Insights, Void, Hapus Produk/Pelanggan/Pengeluaran, Manajemen Tim, Rebuild Proyeksi, Ubah Profil Toko) khusus untuk peran `OWNER`.
   - Sliding-window `RateLimitGuard` membatasi percobaan brute-force pada `POST /auth/login` dan `POST /auth/register`.
   - Cookie sesi di Next.js disetel dengan `httpOnly: true`, `sameSite: 'lax'`, dan `secure: true` di produksi.
3. **Integritas Finansial & Server Authority:**
   - Harga produk, diskon, pajak (`taxRatePct`), total tagihan, dan kembalian dihitung ulang secara otoritatif di server dari data database.
   - Pengurangan stok memakai update kondisional atomik (`stockQuantity >= qty`) dan pelunasan kasbon memakai `SELECT ... FOR UPDATE`.
4. **Proteksi HTTP & Ekspor Data:**
   - Helmet & CORS dikonfigurasi ketat melalui `@ai-coo/security`, ditambah `Permissions-Policy` di [apps/web/next.config.ts](./apps/web/next.config.ts).
   - Ekspor CSV riwayat transaksi menetralkan karakter pemicu formula spreadsheet (`=`, `+`, `-`, `@`, `\t`, `\r`) via `escapeCsvCell`.

---

## 2. Pelaporan Celah Keamanan

Apabila menemukan celah keamanan, **jangan** membuka public GitHub Issue yang memuat detail eksploitasi. Laporkan secara privat kepada pengelola repository beserta:
- Deskripsi celah dan dampak potensial (tenant isolation, RBAC, XSS, akuntansi, dll.).
- Langkah reproduksi minimal.
- Saran mitigasi jika ada.
