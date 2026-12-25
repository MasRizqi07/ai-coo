# REST API Reference: AI COO (`apps/api`)

Base URL lokal: `http://localhost:3001`  
Dokumentasi OpenAPI interaktif (Swagger): `http://localhost:3001/api/docs`

Seluruh payload request dan response menggunakan konvensi **`camelCase`** yang didefinisikan di `@ai-coo/shared-types` dan divalidasi dengan skema Zod di `@ai-coo/validation`.

---

## Konvensi Umum

### Autentikasi
Endpoint privat membutuhkan header:
```http
Authorization: Bearer <JWT_ACCESS_TOKEN>
```
Token JWT wajib memuat klaim `sub` (User ID), `companyId`, dan `role` (`OWNER` atau `STAFF`).

### Format Envelope Response
- **Sukses:**
  ```json
  {
    "data": { ... }
  }
  ```
- **Error (`HttpExceptionFilter`):**
  ```json
  {
    "error": {
      "code": "BAD_REQUEST",
      "message": "Pesan error dalam Bahasa Indonesia",
      "correlationId": "uuid-request-id"
    }
  }
  ```
Prisma error code (`P2002` duplikat, `P2025` tidak ditemukan, `P2003` relasi tidak valid) otomatis diterjemahkan menjadi HTTP `409`, `404`, dan `400`.

### Rate Limiting
Endpoint autentikasi publik dilindungi sliding-window `@RateLimit`:
- `POST /auth/login`: maksimal 10 request / 60 detik per IP.
- `POST /auth/register`: maksimal 5 request / 60 detik per IP.

---

## Daftar Endpoint per Modul

### 1. Health (`@Public`)
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/health` | Publik | Cek status dan latensi PostgreSQL serta Redis. Mengembalikan HTTP `503` jika DB down. |

### 2. Auth
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `POST` | `/auth/register` | Publik | Mendaftarkan `Company` baru beserta akun `OWNER` awal dalam satu transaksi. |
| `POST` | `/auth/login` | Publik | Autentikasi email (case-insensitive) + password bcrypt; menolak akun dengan `isActive = false`. |
| `GET` | `/auth/me` | `OWNER`, `STAFF` | Mengambil profil pengguna aktif beserta profil & pengaturan `company`. |

### 3. Companies
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/companies/profile` | `OWNER`, `STAFF` | Profil toko, pengaturan struk, pajak, batas stok/kasbon, dan ringkasan hitungan entitas. |
| `PATCH` | `/companies/profile` | `OWNER` | Memperbarui nama usaha, tipe bisnis, kontak, alamat, `receiptFooter`, `taxRatePct`, `defaultLowStockLevel`, `defaultKasbonLimit`. |
| `POST` | `/companies/onboarding/complete` | `OWNER` | Menandai `onboardingCompletedAt` di database agar panduan awal tidak muncul kembali. |

### 4. Team & Staff
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/team` | `OWNER` | Daftar seluruh anggota tim pada toko aktif. |
| `POST` | `/team` | `OWNER` | Membuat akun kasir (`STAFF`) atau `OWNER` tambahan. |
| `PATCH` | `/team/:id` | `OWNER` | Mengubah nama, peran, atau status aktif (`isActive`). Menolak menonaktifkan akun sendiri. |
| `POST` | `/team/:id/reset-password` | `OWNER` | Mengatur ulang kata sandi anggota tim (`{ newPassword }`). |

### 5. Products & Inventory
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/products` | `OWNER`, `STAFF` | Daftar produk aktif (mendukung query `limit`, `cursor`, `search`, `category`, `stockStatus`). |
| `GET` | `/products/alerts/summary` | `OWNER`, `STAFF` | Ringkasan ringan jumlah stok kritis (`criticalCount`), menipis (`lowStockCount`), dan total produk aktif. |
| `GET` | `/products/:id` | `OWNER`, `STAFF` | Detail satu produk aktif. |
| `GET` | `/products/:id/movements` | `OWNER`, `STAFF` | Riwayat buku mutasi stok (`SALE`, `VOID_RESTORE`, `RESTOCK`, `STOCK_OPNAME`, `ADJUSTMENT`). |
| `POST` | `/products` | `OWNER` | Menambah produk baru (`name`, `sku`, `barcode`, `unit`, `category`, `price`, `costPrice`, `stockQuantity`, `minStockLevel`). |
| `PATCH` | `/products/:id` | `OWNER` | Memperbarui detail produk secara atomik tanpa menimpa stok berjalan. |
| `POST` | `/products/:id/restock` | `OWNER` | Menambah stok atomik dan mencatat `InventoryMovement(RESTOCK)`. |
| `POST` | `/products/:id/adjust-stock` | `OWNER` | Stok opname atau penyesuaian fisik dengan row lock `FOR UPDATE` (`{ newQuantity, type, notes }`). |
| `DELETE` | `/products/:id` | `OWNER` | Soft delete produk (`deletedAt`) dengan tetap menjaga riwayat `sale_items`. |

### 6. Customers & Kasbon CRM
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/customers` | `OWNER`, `STAFF` | Daftar pelanggan aktif (mendukung `limit`, `cursor`, `search`, `hasKasbon`). |
| `GET` | `/customers/:id` | `OWNER`, `STAFF` | Detail pelanggan beserta `totalSpent` dan `kasbonBalance`. |
| `POST` | `/customers` | `OWNER`, `STAFF` | Mendaftarkan pelanggan baru (normalisasi nomor HP Indonesia). |
| `PATCH` | `/customers/:id` | `OWNER`, `STAFF` | Memperbarui biodata pelanggan tanpa menyentuh `totalSpent` / `kasbonBalance`. |
| `DELETE` | `/customers/:id` | `OWNER` | Soft delete pelanggan; ditolak dengan `400` apabila `kasbonBalance > 0`. |

### 7. Sales (POS, Kasbon Settlement & Void)
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/sales` | `OWNER`, `STAFF` | Riwayat transaksi (mendukung `limit`, `cursor`, `search`, `paymentMethod`, `status`). |
| `GET` | `/sales/:id` | `OWNER`, `STAFF` | Detail transaksi lengkap dengan `items` dan `kasbonPayments`. |
| `POST` | `/sales` | `OWNER`, `STAFF` | Membuat transaksi POS atomik (validasi harga server, pajak, diskon, kurang bayar tunai, potong stok kondisional, update proyeksi WIB). |
| `POST` | `/sales/:id/settle-kasbon` | `OWNER`, `STAFF` | Mencatat pelunasan / cicilan kasbon dengan `SELECT ... FOR UPDATE`, mengaitkan ke shift aktif, dan memperbarui `daily_cashflow_summaries`. |
| `POST` | `/sales/:id/void` | `OWNER` | Membatalkan transaksi secara atomik (kembalikan stok + `VOID_RESTORE`, void cicilan kasbon lintas hari, kurangi saldo pelanggan, tulis `AuditLog`). |

### 8. Cashier Shifts (Z-Report)
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/shifts/current` | `OWNER`, `STAFF` | Status shift terbuka beserta perhitungan live `expectedCash`, `qrisTotal`, `transferTotal`, `kasbonTotal`, `cashExpenseTotal`, `voidTotal`. |
| `GET` | `/shifts` | `OWNER` | Riwayat seluruh Z-Report shift kasir toko. |
| `POST` | `/shifts/open` | `OWNER`, `STAFF` | Membuka shift baru (`{ openingFloat, notes }`). |
| `POST` | `/shifts/close` | `OWNER`, `STAFF` | Menutup shift aktif dan menghitung selisih (`{ actualCash, notes }`). `STAFF` hanya dapat menutup shift miliknya sendiri. |

### 9. Operational Expenses (OpEx)
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/expenses` | `OWNER`, `STAFF` | Daftar pengeluaran operasional (filter `category`, `search`, `limit`). |
| `POST` | `/expenses` | `OWNER`, `STAFF` | Mencatat pengeluaran baru; metode `CASH` otomatis tertaut ke shift aktif dan memperbarui `daily_cashflow_summaries`. |
| `DELETE` | `/expenses/:id` | `OWNER` | Menghapus lunak pengeluaran dan membalikkan angka proyeksi arus kas harian. |

### 10. Dashboard & CQRS Projections
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/dashboard/stats` | `OWNER` | KPI harian/total WIB (omset, laba kotor/bersih jujur, kasbon aktif, stok kritis, shift aktif, daftar kasbon jatuh tempo). |
| `GET` | `/dashboard/charts?days=7\|14\|30` | `OWNER` | Deret waktu harian WIB (`revenue`, `grossProfit`, `expenses`, `netProfit`, `salesCount`). |
| `POST` | `/dashboard/projections/rebuild` | `OWNER` | Membangun ulang seluruh tabel proyeksi CQRS secara deterministik untuk tenant aktif. |

### 11. AI Insights
| Method | Path | Akses | Deskripsi |
| :---: | :--- | :---: | :--- |
| `GET` | `/ai-insights/latest` | `OWNER` | Briefing terbaru (cache-first: Redis -> PostgreSQL -> deterministik). |
| `GET` | `/ai-insights/history?limit=14` | `OWNER` | Arsip riwayat briefing harian tersimpan di PostgreSQL. |
| `GET` | `/ai-insights/velocity` | `OWNER` | Statistik kecepatan penjualan 30 hari dari proyeksi `product_velocity_daily`. |
| `POST` | `/ai-insights/generate` | `OWNER` | Memicu pembuatan briefing baru (cooldown 30 detik, kuota 10x/hari WIB, fallback deterministik tetap tersimpan). |
| `PATCH` | `/ai-insights/:insightId/actions/:actionIndex` | `OWNER` | Memperbarui status eksekusi tindakan (`PENDING`, `COMPLETED`, `DISMISSED`) di PostgreSQL dan menginvalidasi cache. |
