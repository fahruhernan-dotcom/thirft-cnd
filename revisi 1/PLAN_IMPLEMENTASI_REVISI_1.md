# Plan Implementasi Teknis — Revisi 1 (Thrift Inventory & POS)

Dokumen ini merupakan **blueprint teknis pendamping** dari [REVISI_1.md](./REVISI_1.md) agar developer memiliki panduan implementasi yang jelas mulai dari alur bisnis, UX flow, skema database **Supabase**, kontrak API, hingga urutan pengerjaan per fase.

- **Referensi UI/UX & Dashboard Shell:** [https://design.onweekend.online/](https://design.onweekend.online/)
- **Database & Storage:** **Supabase** (PostgreSQL + Supabase Storage)

---

## 1. Arsitektur & Alur End-to-End

```mermaid
flowchart LR
    A["1. Buka Multi-Bal (1..N Bal, 1 Type)\nCatat Jumlah Bal & Modal Bal"] --> B["2. Sortir Grade\nPre-fill A/B/C + Tombol (+) Grade S/Reject"]
    B --> C["3. Update Stok & HPP Rata-rata\nSimpan ke Supabase (bale_batches)"]
    C --> D["4. Bulk Upload Foto Produk\nAuto SKU + Barcode + Cetak Label"]
    D --> E["5. Kasir POS\nScan Barcode + Bayar & Kembalian + Struk"]
    E --> F["6. Keuangan & Profit Bulanan\nOmzet - HPP - Pengeluaran = Net Profit"]
```

---

## 2. Spesifikasi Detail UX: Flow Buka Multi-Bal (Onboarding Stepper)

### Konteks Operasional Owner
Owner membeli bal berisi pakaian acak dalam **1 jenis (Type)** — dan sering kali langsung membuka **lebih dari 1 bal sekaligus** (misal **5 bal Hoodie**). Setelah dibuka, baju disortir ke grade umum (**Grade A, Grade B, Grade C**) dan kadang ada grade spesial (**Grade S / Super / Head**) atau **Reject**. Owner ingin cepat menghitung: *"Dari 5 bal ini dapat berapa pcs total, berapa pcs per bal, berapa modal/pcs, dan estimasi untungnya berapa?"*

### Alur 3 Langkah (Step-by-Step)

#### Step 1 — Info Batch & Modal Bal
| Field | Tipe | Default / Perilaku |
| :--- | :--- | :--- |
| **Kode Batch Bal** | `text` | Auto-generate misal `BAL-202612-001` (bisa diedit) |
| **Jumlah Bal (`bale_count`)** | `number` (`>= 1`) | Default `1` (bisa diisi `3`, `5`, dst.) |
| **Modal per Bal (`cost_per_bale`)** | `currency (Rp)` | Opsional jika user mengisi langsung Total Modal |
| **Total Modal Bal (`total_cost`)** | `currency (Rp)` | Otomatis `bale_count × cost_per_bale` (sinkron 2 arah jika diedit manual) |
| **Tanggal Buka Bal** | `date` | Default hari ini |
| **Catatan / Supplier** | `text` | Opsional (misal: *"Bal Hoodie USA Grade Campur"*) |

#### Step 2 — Pilih 1 Jenis Pakaian (Type)
- Tampilkan daftar **Type** dalam bentuk **option cards / grid button** yang mudah diklik (bukan dropdown campuran):
  - `[ Hoodie ]` `[ Jaket ]` `[ Jeans ]` `[ Kaos ]` `[ Kemeja ]` + tombol `+ Tambah Jenis Baru` (opsional).
- Klik 1 Type → lanjut otomatis atau lewat tombol **Lanjut ke Sortir Grade**.

#### Step 3 — Sortir Grade (Pre-filled A/B/C + Tombol `+` Grade Tambahan)

Begitu Type (misal **Hoodie**) dipilih, baris **Grade A, Grade B, Grade C** otomatis tampil (**pre-filled** dari master `grades` dengan `is_default = true`):

```text
Batch: BAL-202612-001 • 5 Bal Hoodie • Total Modal: Rp 25.000.000
──────────────────────────────────────────────────────────────────────
Grade      | Stok Lama | Qty Hasil Sortir | Harga Jual / pcs | Aksi
──────────────────────────────────────────────────────────────────────
Grade A    |   8 pcs   | [  60 ] pcs      | [ Rp 135.000 ]   | —
Grade B    |  14 pcs   | [ 120 ] pcs      | [ Rp  90.000 ]   | —
Grade C    |   8 pcs   | [  60 ] pcs      | [ Rp  25.000 ]   | —
Grade S *  |   0 pcs   | [  10 ] pcs      | [ Rp 250.000 ]   | [Hapus]
──────────────────────────────────────────────────────────────────────
[ + Tambah Grade Lain (misal: Grade S, Reject, atau Buat Grade Baru) ]
```

**Aturan Interaksi Step 3:**
1. **Hanya Tambah Stok (Hapus Fitur Timpa Stok):** Opsi `= Tetapkan Jumlah Stok` (mode `set` / menimpa stok sistem secara langsung) **dihilangkan dulu** dari form input stok. Input stok masuk bersifat **menambahkan (`+`)** saja; koreksi/penyesuaian jumlah stok sistem dilakukan khusus melalui **Stock Opname**.
2. **Pre-fill Otomatis:** Grade A, B, C langsung muncul dengan harga jual default eksisting dari tabel `items` (jika sudah ada).
3. **Qty `0` Diizinkan:** Jika hasil sortir untuk salah satu grade adalah `0`, user cukup membiarkannya `0` (baris dengan `qty = 0` diabaikan saat insert stok/unpack).
4. **Tombol `+ Tambah Grade`:**
   - Membuka popover/select (bergaya Onweekend UI) untuk memilih grade lain yang sudah ada di master (misal `Grade S`, `Reject`), **atau** ketik nama grade baru → otomatis dibuat di tabel `grades` saat simpan.
   - Mencegah duplikasi grade yang sama dalam 1 batch.
5. **Live Summary Card (Kalkulasi Cepat Owner — Contoh 5 Bal Hoodie):**
   - **Total Hasil Sortir:** `10 + 60 + 120 + 60 = 250 pcs`
   - **Rata-rata per Bal:** `250 ÷ 5 bal = 50 pcs / bal`
   - **Komposisi Grade:** `S: 4% (10)` • `A: 24% (60)` • `B: 48% (120)` • `C: 24% (60)`
   - **Total Modal Bal:** `Rp 25.000.000` (`5 × Rp 5.000.000`)
   - **HPP Rata-rata / pcs:** `Rp 25.000.000 ÷ 250 = Rp 100.000 / pcs`
   - **Estimasi Total Omzet:** `(10×250rb) + (60×135rb) + (120×90rb) + (60×25rb) = Rp 22.900.000` *(jika di bawah modal, tampil indikator kuning/merah agar owner langsung sadar dan bisa sesuaikan harga jual sebelum simpan!)*
   - **Estimasi Profit & Margin:** `Estimasi Omzet - Total Modal` + `% ROI`.

---

## 3. Rancangan Skema Database Supabase (PostgreSQL + Storage)

Aplikasi bermigrasi penuh dari SQLite lokal (`prisma/dev.db`) ke **Supabase PostgreSQL** + **Supabase Storage** (bucket `product-images`).

### Ringkasan Tabel & Kolom Utama

```sql
-- 1. Master Jenis Pakaian
CREATE TABLE IF NOT EXISTS types (
  id BIGSERIAL PRIMARY KEY,
  type_name VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Master Grade (dukung pre-fill A/B/C & grade tambahan seperti Grade S / Reject)
CREATE TABLE IF NOT EXISTS grades (
  id BIGSERIAL PRIMARY KEY,
  grade_name VARCHAR(50) NOT NULL UNIQUE, -- 'S', 'A', 'B', 'C', 'Reject'
  sort_order INT NOT NULL DEFAULT 10,
  is_default BOOLEAN NOT NULL DEFAULT false, -- true untuk A, B, C agar auto pre-fill
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Batch Buka Bal (mendukung 1..N bal dalam 1 Type + modal per bal)
CREATE TABLE IF NOT EXISTS bale_batches (
  id BIGSERIAL PRIMARY KEY,
  batch_code VARCHAR(50) NOT NULL UNIQUE,
  type_id BIGINT NOT NULL REFERENCES types(id) ON DELETE RESTRICT,
  bale_count INT NOT NULL DEFAULT 1 CHECK (bale_count >= 1),
  cost_per_bale NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_pcs INT NOT NULL DEFAULT 0,
  avg_unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Detail Hasil Sortir Grade per Batch Bal
CREATE TABLE IF NOT EXISTS bale_sort_items (
  id BIGSERIAL PRIMARY KEY,
  batch_id BIGINT NOT NULL REFERENCES bale_batches(id) ON DELETE CASCADE,
  grade_id BIGINT NOT NULL REFERENCES grades(id) ON DELETE RESTRICT,
  qty INT NOT NULL CHECK (qty > 0),
  selling_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  avg_unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  CONSTRAINT unique_batch_grade UNIQUE (batch_id, grade_id)
);

-- 5. Katalog Item / Produk (dukung SKU, Barcode, Foto Produk & HPP)
CREATE TABLE IF NOT EXISTS items (
  id BIGSERIAL PRIMARY KEY,
  sku VARCHAR(64) UNIQUE,
  barcode VARCHAR(64) UNIQUE,
  type_id BIGINT NOT NULL REFERENCES types(id) ON DELETE RESTRICT,
  grade_id BIGINT NOT NULL REFERENCES grades(id) ON DELETE RESTRICT,
  bale_batch_id BIGINT REFERENCES bale_batches(id) ON DELETE SET NULL,
  name VARCHAR(150),
  image_url TEXT,
  cost_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  price NUMERIC(14,2) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Transaksi Penjualan POS (dengan pembayaran customer & kembalian)
CREATE TABLE IF NOT EXISTS sales (
  id BIGSERIAL PRIMARY KEY,
  receipt_no VARCHAR(50) UNIQUE,
  sold_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  total NUMERIC(14,2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(20) NOT NULL DEFAULT 'cash'
    CHECK (payment_method IN ('cash', 'qris', 'transfer', 'debit')),
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  change_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  note TEXT
);

-- 7. Detail Item Terjual (snapshot harga jual & HPP saat transaksi)
CREATE TABLE IF NOT EXISTS sales_detail (
  id BIGSERIAL PRIMARY KEY,
  sale_id BIGINT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  item_id BIGINT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  qty INT NOT NULL CHECK (qty > 0),
  price_at_sale NUMERIC(14,2) NOT NULL,
  cost_at_sale NUMERIC(14,2) NOT NULL DEFAULT 0,
  subtotal NUMERIC(14,2) NOT NULL
);

-- 8. Pengeluaran Operasional Toko (untuk Laporan Keuangan & Profit Bulanan)
CREATE TABLE IF NOT EXISTS expenses (
  id BIGSERIAL PRIMARY KEY,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category VARCHAR(50) NOT NULL, -- 'kulakan_bal', 'sewa', 'listrik', 'kemasan', 'gaji', 'lainnya'
  description TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  bale_batch_id BIGINT REFERENCES bale_batches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Stock Opname (tetap dipertahankan)
CREATE TABLE IF NOT EXISTS stock_check (
  id BIGSERIAL PRIMARY KEY,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_by VARCHAR(100),
  note TEXT
);

CREATE TABLE IF NOT EXISTS stock_check_detail (
  id BIGSERIAL PRIMARY KEY,
  stock_check_id BIGINT NOT NULL REFERENCES stock_check(id) ON DELETE CASCADE,
  item_id BIGINT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  system_qty INT NOT NULL,
  actual_qty INT NOT NULL,
  difference INT NOT NULL
);
```

### Supabase Storage & Environment
- Buat bucket **`product-images`** (public read atau signed URL) untuk menyimpan hasil upload foto produk satuan maupun bulk upload barcode massal.
- Sediakan file **`.env.example`**:
  ```env
  DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
  DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"
  NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT-REF].supabase.co"
  NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
  SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
  ```

---

## 4. Kontrak API yang Perlu Disiapkan / Diperbarui

| Endpoint | Method | Fungsi & Payload Inti |
| :--- | :---: | :--- |
| `/api/bale-intake` | `POST` | Simpan 1 batch buka `N` bal (1 Type) + array `lines: [{ gradeId \| newGradeName, qty, sellingPrice }]` secara atomik dalam 1 transaksi DB; update stok & HPP item + opsional catat riwayat modal bal. |
| `/api/bale-intake` | `GET` | Riwayat batch buka bal (jumlah bal, modal, total pcs, avg pcs/bal, estimasi omzet & profit). |
| `/api/products/bulk-barcode` | `POST` | Terima batch upload foto (Supabase Storage URLs) + default/per-row `typeId`, `gradeId`, `costPrice`, `price` → auto generate `sku` unik + `barcode` (Code128/EAN) dan simpan ke `items`. |
| `/api/sales` | `POST` | Terima `items`, `paymentMethod`, `paidAmount`; validasi `paidAmount >= total` (untuk tunai), hitung `changeAmount`, snapshot `priceAtSale` & `costAtSale`, decrement stok secara atomik. |
| `/api/expenses` | `GET/POST/DELETE` | CRUD pencatatan pengeluaran operasional per tanggal & kategori. |
| `/api/finance/monthly` | `GET` | Query `?month=2026-12` atau `?year=2026` → kembalikan `revenue` (omzet), `cogs` (HPP barang terjual), `grossProfit`, `operatingExpenses`, `netProfit`, `marginPercent`, dan array tren 12 bulan. |

---

## 5. Roadmap Pengerjaan Bertahap (Phase 1 – Phase 5)

### Phase 1 — Migrasi Database & Storage ke Supabase
- [ ] Setup project Supabase (PostgreSQL + Storage bucket `product-images`).
- [ ] Migrasi `prisma/schema.prisma` ke `provider = "postgresql"` (atau Supabase client) sesuai skema di Bagian 3.
- [ ] Seed data awal (`types`, `grades` dengan `is_default = true` untuk `A, B, C` dan opsi `S`, `Reject`).

### Phase 2 — Layout Onweekend Dashboard & Polish UI/UX
- [ ] Ganti top navbar menjadi **Onweekend Dashboard Sidebar Layout** ([design.onweekend.online](https://design.onweekend.online/)).
- [ ] Ganti seluruh `<select>` native dengan komponen Custom Select (Radix UI / Onweekend style).
- [ ] Rapikan tabel `/inventory`, `/stock-check`, dan struk `/pos` (hapus semua label nama kolom DB mentah, terapkan `tabular-nums`, rapikan hierarki badge & tombol).

### Phase 3 — Flow Buka Multi-Bal & Upgrade Kasir POS
- [ ] Bangun modal/halaman **Buka Bal (Onboarding 3 Step)**: `Jumlah Bal & Modal Bal` → `Pilih 1 Type` → `Pre-filled Grade A/B/C + Tombol (+) Grade Custom + Live Summary Calculator`.
- [ ] Upgrade `/pos`: input **Uang Dibayar Customer**, tombol nominal cepat, pilihan **Metode Pembayaran**, kalkulasi **Kembalian** real-time, validasi bayar kurang, update struk cetak, dan dukungan **Scan Barcode**.

### Phase 4 — Bulk Upload Foto → Auto SKU & Barcode Massal
- [ ] Bangun halaman **Barcode Massal (`/barcodes`)**: drag-and-drop multi foto → upload ke Supabase Storage → auto-generate SKU & barcode Code128 → edit massal/per-baris → simpan ke katalog.
- [ ] Bangun tampilan **Cetak Label Barcode Massal** (print-friendly grid untuk kertas stiker/A4/thermal).

### Phase 5 — Modul Keuangan & Laporan Keuntungan Bulanan
- [ ] Bangun halaman **Keuangan (`/finance`)**: rekap Omzet, HPP, Laba Kotor, Pengeluaran, dan Net Profit per bulan + grafik tren bulanan + manajemen input pengeluaran operasional.
- [ ] Pengujian end-to-end (buka 5 bal → generate barcode → jual di POS dengan kembalian → cek laporan profit bulan berjalan) dan pastikan tidak ada error build maupun console.
