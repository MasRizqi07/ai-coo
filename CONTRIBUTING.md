# Contributing Guide: AI COO

Terima kasih telah berkontribusi pada **AI COO**. Panduan ini memastikan setiap perubahan tetap sinkron lintas lapisan monorepo dan lolos gerbang kualitas tanpa regresi.

---

## 1. Aturan Sinkronisasi Kontrak 5-Lapis

Setiap kali menambah atau mengubah kolom database, DTO, atau respons API, perbarui kelima lapisan berikut secara berurutan:
1. **Database:** [packages/database/prisma/schema.prisma](./packages/database/prisma/schema.prisma) + migrasi SQL + [rls.sql](./packages/database/prisma/rls.sql) (jika menambah tabel tenant baru). Jalankan `pnpm --filter @ai-coo/database build`.
2. **Shared Types:** [packages/shared-types/src/](./packages/shared-types/src/) (selalu `camelCase`). Jalankan `pnpm --filter @ai-coo/shared-types build`.
3. **Validation:** [packages/validation/src/schemas/](./packages/validation/src/schemas/). Jalankan `pnpm --filter @ai-coo/validation build`.
4. **Backend API:** Modul di `apps/api/src/modules/` menggunakan `ZodValidationPipe`, `withTenantTransaction`, dan `@Roles(Role.OWNER)` untuk endpoint khusus pemilik.
5. **Frontend Web:** Server Actions di `apps/web/src/app/actions/` dan Client Views di `apps/web/src/app/(dashboard)/` mengimpor tipe langsung dari `@ai-coo/shared-types`.

---

## 2. Invarian Teknik yang Tidak Boleh Dilanggar

- **Nol Fitur Simulasi:** Jangan pernah menambahkan tombol, aksi, atau state yang mengandalkan `setTimeout`, `Math.random()`, atau `localStorage` untuk berpura-pura menyimpan data server.
- **Transaction-Local RLS:** Dilarang memanggil `set_config('app.current_tenant_id', ..., false)`. Selalu bungkus query tenant dengan `PrismaService.withTenantTransaction(companyId, fn)`.
- **Zona Waktu WIB (`Asia/Jakarta`):** Semua agregasi harian, filter riwayat, dan penjadwalan laporan menggunakan utilitas `wib-date.util.ts` / `getWibDateString`.
- **Standar UI & Aksesibilitas (`DESIGN.md`):**
  - Gunakan token semantik (`bg-canvas`, `bg-surface`, `bg-elevated`, `text-ink`, `bg-accent`, `border-line`, `border-line-control`) agar Dark & Light Mode tetap lulus WCAG 2.2 AA.
  - Jangan membungkus `<Button>` di dalam `<Link>`; gunakan `<Link className={buttonVariants(...)}>`.
  - Gunakan `<Modal>` dan `<Drawer>` untuk overlay agar focus trap, `Escape`, dan pemulihan fokus tetap terjaga.
  - Pastikan semua teks UI Bahasa Indonesia bebas karakter em dash.

---

## 3. Gerbang Verifikasi Sebelum Pull Request

Jalankan seluruh perintah berikut sebelum membuka PR:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm --filter @ai-coo/api test:e2e
pnpm build
```

Jangan pernah mengaktifkan kembali `ignoreDuringBuilds` atau `ignoreBuildErrors` di [apps/web/next.config.ts](./apps/web/next.config.ts).
