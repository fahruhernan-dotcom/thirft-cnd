# Daftar Revisi 1 — Prototype Inventory & POS

- **Repository:** `prototype-inventory`
- **Referensi UI/UX & Dashboard Layout:** [Onweekend UI (https://design.onweekend.online/)](https://design.onweekend.online/)
- **Database Target:** **Supabase** (PostgreSQL + Supabase Storage)
- **Blueprint Implementasi Teknis:** Lihat [PLAN_IMPLEMENTASI_REVISI_1.md](./PLAN_IMPLEMENTASI_REVISI_1.md) untuk rancangan alur, skema Supabase, kontrak API, dan fase pengerjaan.
- **Status:** Siap kirim (Revisi 1)

---

## Ringkasan Poin Revisi

| No | Area / Modul | Fokus Revisi | Prioritas |
| :-: | :--- | :--- | :-: |
| 1 | Layout & Design System | Ganti top navbar menjadi **Onweekend Dashboard** (sidebar layout) sesuai [design.onweekend.online](https://design.onweekend.online/) | Tinggi |
| 2 | Kasir POS (`/pos`) | Tambah input pembayaran customer, hitung uang kembalian otomatis, metode bayar, dan dukungan scan barcode | Tinggi |
| 3 | Komponen Dropdown | Ganti seluruh native `<select>` basic menjadi custom dropdown modern sesuai referensi UI/UX | Tinggi |
| 4 | Katalog & Stok (`/inventory`) | Perbaikan UI/UX tabel, hapus label kolom DB mentah, alignment angka, dan hierarki visual | Tinggi |
| 5 | Form Input Stok / Buka Bal (`/inventory`) | Alur bertahap 1 per 1 untuk **buka 1..N bal (1 Type)**: catat jumlah bal & modal bal, pilih Type, **pre-fill Grade A/B/C** + tombol **`+` tambah Grade (misal Grade S)** + kalkulasi cepat hasil bal | Tinggi |
| 6 | Barcode Massal & Foto Produk | Fitur upload foto produk massal → auto generate **kode produk (SKU) + barcode** & cetak label massal | Tinggi |
| 7 | Keuangan & Profit Bulanan | Modul keuangan (omzet, HPP/modal, pengeluaran operasional, laba bersih & grafik/rekap per bulan) | Tinggi |
| 8 | Database & Storage | Migrasi dari SQLite lokal ke **Supabase** (PostgreSQL + Supabase Storage untuk foto produk) | Tinggi |

---

## Analisis Kebutuhan Client vs Prototype Saat Ini

### Pesan / Kebutuhan dari Client
> *"Aplikasi atau web khusus untuk kasir yang bisa manajemen stok, terus keuangan, keuntungan tiap bulan dll. Intinya juga butuh yang bisa bikin barcode per produk secara instan & massal — misal masukkan/upload foto langsung bisa ngasih kode produk sama barcode-nya."*

### Gap Analysis (Perbandingan dengan Kondisi Sekarang)

| Kebutuhan Client | Kondisi Prototype Saat Ini | Gap / Yang Perlu Dikerjakan |
| :--- | :--- | :--- |
| **Kasir (POS)** | Sudah ada (pilih item, keranjang, checkout, proteksi oversell, struk dasar) | Belum ada **input pembayaran customer & uang kembalian**, pilihan **metode pembayaran** (Tunai/QRIS/Transfer), dan **scan barcode** di kasir. |
| **Manajemen Stok** | Sudah ada (kombinasi `Jenis × Grade`, input stok masuk, stock opname) | Belum mendukung **produk satuan / per-SKU dengan foto & barcode** (baru agregat jenis + grade). |
| **Keuangan & Keuntungan Bulanan** | **Belum ada** (Dashboard baru menampilkan omzet hari ini & estimasi valuasi stok) | Belum ada field **harga modal / HPP**, modul **pengeluaran operasional**, dan halaman **Laporan Keuangan & Laba/Rugi per Bulan**. |
| **Barcode per Produk Instan & Massal (Upload Foto → SKU + Barcode)** | **Belum ada** | Perlu fitur **bulk upload foto produk** → otomatis generate **Kode Produk (SKU) + Barcode** (Code128/EAN), preview & **cetak stiker/label barcode massal**, serta scan barcode saat transaksi POS. |
| **Database Supabase** | **Belum terhubung** (aplikasi masih memakai SQLite lokal `prisma/dev.db`; file `supabase_schema.sql` hanya skema terpisah yang belum dipakai) | Migrasi penuh ke **Supabase PostgreSQL** + **Supabase Storage** untuk menyimpan foto produk. |
| **UI/UX & Layout** | Top navbar standar, dropdown masih native `<select>`, header tabel masih menampilkan nama kolom DB mentah | Ubah ke layout **Onweekend Dashboard** (sidebar terkelompok) dan rapikan seluruh komponen sesuai [design.onweekend.online](https://design.onweekend.online/). |

---

## 1. Ganti Layout ke Onweekend Dashboard (Sidebar Layout)

### Perbandingan Layout

**Layout Saat Ini (Top Navbar):**
![Layout Navbar Saat Ini](./images/04-layout-sekarang.png)

**Referensi Target (Onweekend Dashboard):**
![Referensi Onweekend Dashboard](./images/05-referensi-onweekend-dashboard.png)

### Detail Revisi yang Diminta
1. **Ganti Shell Navigasi dari Top Navbar ke Sidebar Dashboard (Onweekend Style)**
   - Mengacu langsung pada layout & komponen **[https://design.onweekend.online/](https://design.onweekend.online/)**.
   - Sidebar kiri dengan struktur bersih, search bar global (opsional), dan pengelompokan menu per kategori:
     - **Overview:** `Dashboard`
     - **Operasional:** `Kasir (POS)`, `Katalog & Stok`, `Barcode Massal`, `Stock Opname`
     - **Keuangan:** `Ringkasan Keuangan`, `Pengeluaran`, `Laporan Profit Bulanan`
   - Area konten utama berada dalam container bersih (`white surface` dengan border halus & spacing rapi), bukan halaman polos yang terlalu melebar.
   - Responsif untuk layar laptop/desktop kasir maupun tablet/mobile (collapsible sidebar/drawer).

---

## 2. Kasir (POS): Pembayaran Customer, Uang Kembalian & Scan Barcode

![Keranjang Kasir Saat Ini](./images/01-pos-pembayaran.png)

### Lokasi File Terkait
- `src/app/pos/page.tsx`
- `src/app/api/sales/route.ts`

### Kondisi Saat Ini
Pada panel **Keranjang Kasir**, hanya terdapat **Total Pembayaran** dan tombol langsung **Selesaikan Transaksi**. Belum ada input nominal bayar customer dan perhitungan uang kembalian.

### Detail Revisi yang Diminta
1. **Input Pembayaran Customer (`Uang Dibayar` / `Tunai Diterima`)**
   - Tambahkan field input nominal uang yang dibayarkan customer di bawah `Total Pembayaran` sebelum tombol `Selesaikan Transaksi`.
   - Tambahkan pilihan metode pembayaran (minimal: **Tunai**, **QRIS**, **Transfer**). Untuk non-tunai (QRIS/Transfer), nominal bayar otomatis sama dengan total.
   - *(Disarankan)* Sediakan tombol nominal cepat (**Uang Pas**, **Rp 50.000**, **Rp 100.000**, **Rp 200.000**) untuk mempercepat transaksi tunai.
2. **Kalkulasi Otomatis Uang Kembalian**
   - Hitung real-time: `Kembalian = Uang Dibayar - Total Pembayaran`.
   - Jika `Uang Dibayar < Total Pembayaran` (atau kosong saat metode Tunai):
     - Tampilkan peringatan kekurangan bayar (contoh: `Kurang Rp 30.000`).
     - Nonaktifkan (**disable**) tombol `Selesaikan Transaksi`.
   - Jika `Uang Dibayar >= Total Pembayaran`:
     - Tampilkan nominal **Kembalian** dengan jelas (contoh: `Kembalian: Rp 20.000` atau `Uang Pas (Rp 0)`).
3. **Update Struk Transaksi (Receipt Modal & Print)**
   - Tampilkan detail **Metode Bayar**, **Total**, **Uang Dibayar**, dan **Kembalian** pada modal struk dan versi cetak.
   - Hapus teks teknis seperti `Snapshot Harga Saat Transaksi (price_at_sale)` dari tampilan struk customer.
4. **Dukungan Scan Barcode di Kasir**
   - Input pencarian di `/pos` mendukung scan langsung dari **barcode scanner** (keyboard wedge / auto-enter) maupun kamera/input kode produk untuk langsung menambahkan item ke keranjang.
5. **Simpan Data Pembayaran ke Backend**
   - Simpan `payment_method`, `paid_amount`, dan `change_amount` pada tabel `sales` dan validasi di `POST /api/sales`.

---

## 3. Perbaikan Komponen Dropdown (Masih Basic Native `<select>`)

![Dropdown Masih Basic](./images/02-dropdown-basic.png)

### Lokasi File Terkait
Seluruh elemen `<select>` bawaan browser, khususnya di `src/app/inventory/page.tsx`:
- Filter **Semua Jenis** & **Semua Grade**
- Modal **Form Input Stok Masuk** → dropdown **Target Pakaian**
- Modal **Tambah Kombinasi Baru** → dropdown **Jenis Pakaian** & **Grade**

### Detail Revisi yang Diminta
1. Ganti seluruh `<select>` native dengan komponen **Custom Select / Dropdown** yang rapi dan aksesibel mengikuti **[https://design.onweekend.online/](https://design.onweekend.online/)** (berbasis Radix UI primitives).
2. Pastikan konsistensi border, radius, elevation/shadow popover, state hover/selected (checkmark), navigasi keyboard, dan tampilan filter bar seperti pada referensi Onweekend Dashboard di atas.

---

## 4. Perbaikan UI/UX Halaman Katalog & Stok (Foto Ketiga)

![Halaman Katalog & Stok Saat Ini](./images/03-katalog-uiux.png)

### Lokasi File Terkait
- `src/app/inventory/page.tsx` (serta konsistensi copywriting di `src/app/stock-check/page.tsx` & `src/app/pos/page.tsx`)

### Temuan Masalah UI/UX Saat Ini
1. **Header Tabel Menampilkan Nama Kolom Database Mentah**
   - Masih muncul teks teknis seperti `JENIS PAKAIAN (TYPE_NAME)`, `GRADE (GRADE_NAME)`, `HARGA JUAL (PRICE)`, dan `STOK SISTEM (STOCK)`.
   - *(Hal serupa juga ditemukan di `/stock-check`: `checked_by`, `note`, `system_qty`, `actual_qty`, `difference` — harap dibersihkan juga).*
2. **Alignment & Kepadatan Tabel Kurang Rapi**
   - Jarak antar kolom terlalu renggang secara horizontal sehingga sulit memindai data.
   - Kolom angka (`Harga Jual`, `Stok`) belum rata kanan dan belum menggunakan `tabular-nums`.
   - Kolom `ITEM ID` (`#13, #14, #15, #7...`) kurang relevan bagi pengguna operasional — sebaiknya diganti dengan **Kode Produk / SKU** (dan thumbnail foto produk jika sudah ada).
3. **Visual Noise Badge & Redundansi Tombol**
   - Badge `Grade A/B/C` dan badge `Status Stok` (`Tersedia`) sama-sama memakai warna mencolok sehingga saling bersaing secara visual.
   - Tombol `Input Stok` muncul berulang-ulang di navbar, header, dan tiap baris dengan bobot visual serupa.

### Detail Revisi yang Diminta
1. Bersihkan semua istilah kolom database dari UI; gunakan bahasa natural untuk operasional toko.
2. Terapkan gaya tabel yang compact, tenang, dan konsisten sesuai **[https://design.onweekend.online/](https://design.onweekend.online/)**:
   - Angka (`Harga Modal`, `Harga Jual`, `Stok`) rata kanan dengan `tabular-nums`.
   - Tampilkan **Thumbnail Foto**, **Kode Produk/SKU**, **Barcode**, **Jenis & Grade**, **Harga**, **Stok**, **Status**, dan **Aksi** (Input Stok / Edit / Cetak Barcode).
   - Bedakan style visual antara tag Grade (subtle/outline) dan Status Stok (semantic dot/soft badge).

---

## 5. UX Form Input Stok Masuk & Modal per Bal — Alur Bertahap (Onboarding / Repeatable Grade Lines)

![Dropdown Target Pakaian Saat Ini](./images/06-form-input-stok-target.png)

### Lokasi File Terkait
- `src/app/inventory/page.tsx` (modal **Form Input Stok Masuk** — bagian `Target Pakaian`)
- `src/app/api/stock-intake/route.ts` (endpoint simpan stok masuk & data bal)

### Kondisi Saat Ini
1. Pada modal **Form Input Stok Masuk**, pemilihan `Target Pakaian` masih digabung dalam **satu dropdown panjang** yang mencampur semua kombinasi `Jenis • Grade` sekaligus (`Hoodie • Grade A`, `Hoodie • Grade B`, `Jaket • Grade A`, dst.) — susah dicari dan mengharuskan user input berulang kali per grade.
2. **Belum ada pencatatan Harga Modal per Bal (Bale)** saat buka bal / input stok masuk, padahal untuk perhitungan keuangan & profit bulanan thrift shop, modal kulakan dicatat per bal.
3. Terdapat opsi **`= Tetapkan Jumlah Stok` (Menimpa stok sistem secara langsung)** pada form input stok masuk yang berisiko menyebabkan stok tertimpa tidak sengaja dan merusak audit stok.

![Opsi Timpa Stok yang Harus Dihapus](./images/07-hapus-fitur-timpa-stok.png)

### Detail Revisi yang Diminta
1. **Ubah Menjadi Alur Bertahap 1 per 1 (Gaya Onboarding / Stepper) untuk Skenario Buka 1 hingga Banyak Bal (1 Type)**
   - **Konteks Bisnis:** Owner membeli bal berisi pakaian acak dalam **1 type** (sering kali langsung buka **beberapa bal sekaligus**, misalnya **5 bal Hoodie**). Setelah bal dibuka, owner/tim menyaring (sortir) baju mana yang masuk Grade A, B, C, atau grade spesial seperti **Grade S / Super** maupun **Reject**.
   - **Step 1 — Info Batch & Modal per Bal:**
     - Input **Jumlah Bal** (default `1`, bisa diisi `5`, dst.), **Harga Modal per Bal (Rp)** (atau input **Total Modal** langsung — otomatis saling hitung: `Total Modal = Jumlah Bal × Harga Modal per Bal`), **Nama/Kode Batch Bal** (auto-generate misal `BAL-202612-001`, bisa diedit), tanggal buka bal, dan catatan sumber bal.
     - *(Opsional)* Sediakan tab/mode **Koreksi Stok Manual** jika hanya ingin ubah stok satuan tanpa buka bal.
   - **Step 2 — Pilih 1 Jenis Pakaian (Type):**
     - Pilih **Jenis Pakaian (Type)** dulu secara terpisah (misal: `Hoodie`, `Jaket`, `Jeans`, `Kaos`, `Kemeja`) dalam bentuk card/pilihan cepat — jangan dicampur dengan grade dalam 1 dropdown.
   - **Step 3 — Input Hasil Sortir Grade (Pre-filled Grade A/B/C + Tombol `+` Grade Tambahan):**
     - Begitu Type dipilih, **baris Grade umum (`Grade A`, `Grade B`, `Grade C`) langsung otomatis muncul (pre-filled)** sehingga owner cukup mengisi jumlah (`Qty`) dan cek/ubah harga jualnya tanpa harus klik tambah satu per satu.
     - Baris dengan `Qty = 0` boleh dibiarkan `0` (otomatis diabaikan saat simpan jika tidak ada hasil di grade tersebut).
     - Sediakan tombol **`+ Tambah Grade`** untuk menambahkan baris grade di luar standar (misal **Grade S / Super / Head**, **Reject**, atau **buat grade baru langsung** yang tersimpan ke master `grades`).
     - Tampilkan **Kartu Kalkulasi Cepat (Live Summary)** agar owner bisa langsung melihat performa bal yang baru dibuka:
       - **Total Pcs Didapat** dari `N` bal + **Rata-rata Pcs per Bal** (`Total Pcs ÷ Jumlah Bal`)
       - **Breakdown Komposisi (%) per Grade** (misal: Grade S 4%, Grade A 24%, Grade B 48%, Grade C 24%)
       - **Total Modal Bal** & **HPP Rata-rata per Pcs** (`Total Modal ÷ Total Pcs`)
       - **Estimasi Total Omzet** (`Σ qty × harga jual`) & **Estimasi Profit Bersih Bal** (`Estimasi Omzet - Total Modal`) + **Margin / ROI (%)**
2. **Hapus Fitur Timpa Stok (`= Tetapkan Jumlah Stok`) dari Form Input Stok**
   - **Jangan tampilkan dulu** opsi `= Tetapkan Jumlah Stok` (mode `set` / menimpa stok secara langsung) di modal Form Input Stok Masuk.
   - Form input stok hanya berfungsi **menambahkan stok masuk (`+`)** agar riwayat stok dan modal bal tetap aman/akurat. Penyesuaian atau penyamaan stok fisik tetap dilakukan khusus melalui halaman **Stock Opname (`/stock-check`)**.
3. **Navigasi & Kemudahan Input**
   - Tampilkan indikator langkah (`1. Info & Modal Bal` → `2. Pilih Jenis` → `3. Sortir Grade & Ringkasan`) beserta tombol **Kembali** agar mudah koreksi sebelum disimpan.
   - Lihat simulasi angka lengkap, wireframe, dan kontrak API di **[PLAN_IMPLEMENTASI_REVISI_1.md](./PLAN_IMPLEMENTASI_REVISI_1.md)**.

---

## 6. Fitur Baru: Generate Barcode per Produk Secara Instan & Massal

### Kebutuhan Client
Saat memasukkan/upload foto produk secara banyak sekaligus (massal), sistem langsung otomatis menghasilkan **kode produk (SKU)** dan **barcode** untuk masing-masing produk.

### Detail Fitur yang Diminta
1. **Bulk Upload Foto Produk (Drag & Drop Multi-File)**
   - User bisa memilih/upload banyak foto pakaian sekaligus (misal 10–50 foto dalam satu batch).
   - Setiap foto otomatis membuat baris draft produk baru yang langsung terisi:
     - **Thumbnail Foto** (diupload ke Supabase Storage)
     - **Kode Produk / SKU Otomatis** (unik, misal format `THF-202612-0001` atau berbasis kategori + grade + urutan)
     - **Barcode Otomatis** (Code128 / EAN-13 yang terhubung ke SKU)
   - User dapat mengatur nilai default massal per batch (misal: set Kategori, Grade, Harga Modal/HPP, dan Harga Jual untuk semua item sekaligus, lalu edit cepat per baris jika ada yang berbeda).
2. **Preview & Cetak Label Barcode Massal**
   - Tampilan preview stiker/label barcode (berisi barcode, kode produk, nama/grade, dan harga jual).
   - Fitur **Cetak Massal (Print Sheet / PDF)** — mendukung pilih beberapa produk sekaligus atau seluruh batch untuk dicetak ke kertas stiker/label thermal atau A4.
3. **Integrasi Langsung ke Katalog & Kasir POS**
   - Produk yang tersimpan langsung masuk ke katalog stok dan bisa langsung di-scan barcode-nya pada halaman Kasir (`/pos`).

---

## 7. Fitur Baru: Modul Keuangan & Laporan Keuntungan (Profit) Bulanan

### Kebutuhan Client
Sistem dapat memantau **keuangan toko** dan **keuntungan (profit) tiap bulan**.

### Detail Fitur yang Diminta
1. **Pencatatan Modal per Bal & HPP (`bales.purchase_cost` & `cost_price`)**
   - Setiap buka bal mencatat **Harga Modal Bal (`purchase_cost`)** sehingga modal kulakan tercatat otomatis per bal, serta bisa menghitung estimasi HPP rata-rata per pcs (`modal_bal / total_pcs_bal`) dan menyimpan snapshot `cost_at_sale` di setiap detail transaksi penjualan (`sales_detail`) agar perhitungan profit historis akurat.
2. **Pencatatan Pengeluaran Operasional (`Expenses`)**
   - Fitur catat biaya operasional toko (misal: beli bal/kulakan, sewa tempat, listrik, plastik/kemasan, gaji karyawan, dll) lengkap dengan kategori, nominal, tanggal, dan catatan.
3. **Halaman Laporan Keuangan & Profit Bulanan (`/finance`)**
   - Filter berdasarkan **Bulan & Tahun** (serta ringkasan tahunan / tren per bulan).
   - Kartu metrik utama:
     - **Total Omzet (Pendapatan Penjualan)**
     - **Total HPP (Modal Barang Terjual)**
     - **Laba Kotor (`Omzet - HPP`)**
     - **Total Pengeluaran Operasional**
     - **Keuntungan Bersih / Net Profit (`Laba Kotor - Pengeluaran`)** + Margin (%)
   - Grafik/tabel perbandingan **Omzet vs Pengeluaran vs Profit per Bulan** (12 bulan terakhir).
   - Export rekap bulanan (CSV/Excel) *(opsional/nilai tambah)*.

---

## 8. Migrasi Database ke Supabase (PostgreSQL + Storage)

### Kondisi Saat Ini
- Aplikasi saat ini masih menggunakan **SQLite lokal (`prisma/dev.db`)** sesuai `prisma/schema.prisma`.
- File `supabase_schema.sql` yang ada di repo belum terhubung ke aplikasi dan belum mencakup fitur pembayaran/kembalian, HPP, pengeluaran, foto produk, maupun SKU/barcode.

### Detail Revisi yang Diminta
1. **Setup & Hubungkan ke Supabase**
   - Buat project/database **Supabase** (PostgreSQL) dan hubungkan aplikasi Next.js ke Supabase (baik melalui Prisma dengan `provider = "postgresql"` + `DATABASE_URL` / `DIRECT_URL`, maupun Supabase JS Client).
   - Sediakan `.env.example` yang jelas untuk konfigurasi koneksi Supabase.
2. **Setup Supabase Storage**
   - Buat bucket storage (misal `product-images`) untuk menyimpan foto produk hasil upload satuan maupun massal.
3. **Skema Database Supabase yang Perlu Disiapkan / Diperbarui**
   - `types` / `categories` & `grades` (master jenis pakaian & grade)
   - `bales` & `bal_unpack_items` (pencatatan buka bal: `bal_code`, `purchase_cost` / modal per bal, `opened_at`, rincian `type_id`, `grade_id`, `qty`, `avg_unit_cost`)
   - `items` / `products`: tambahkan kolom `sku` (unique), `barcode` (unique), `image_url`, `cost_price` (HPP/modal), `price` (harga jual), `stock`
   - `sales`: tambahkan `payment_method`, `paid_amount`, `change_amount`, `total`
   - `sales_detail`: tambahkan `cost_at_sale` (snapshot HPP saat terjual) & `price_at_sale`
   - `expenses` (tabel baru): `id`, `expense_date`, `category`, `description`, `amount`, `created_at`
   - `stock_check` & `stock_check_detail` (audit fisik / stock opname)
   - Sertakan script migrasi / SQL schema terbaru + seed data agar mudah dijalankan ulang.

---

## Catatan Tambahan Reviewer
> *(Silakan tambahkan poin revisi atau catatan khusus lainnya di bawah ini sebelum dikirim)*

- [ ] *(Tambahkan poin di sini...)*

---

## Checklist Verifikasi Sebelum Submit Revisi

- [ ] Layout aplikasi sudah beralih ke **Onweekend Dashboard** (sidebar layout) sesuai [https://design.onweekend.online/](https://design.onweekend.online/).
- [ ] Halaman `/pos` memiliki input pembayaran customer, metode bayar, hitung kembalian otomatis, validasi bayar kurang, scan barcode, dan detail bayar + kembalian di struk.
- [ ] Seluruh dropdown native `<select>` sudah diganti custom dropdown yang rapi.
- [ ] Halaman `/inventory` bebas dari label kolom DB mentah dan tampilan tabel rapi, compact, serta konsisten.
- [ ] Form **Input Stok Masuk / Buka Bal** mendukung input **1..N bal dalam 1 Type**, mencatat **Modal per Bal / Total Modal**, otomatis **pre-fill Grade A, B, C**, menyediakan tombol **`+` untuk tambah Grade (misal Grade S / custom)**, menampilkan **kalkulasi cepat hasil bal**, dan **opsi timpa stok (`= Tetapkan Jumlah Stok`) sudah dihilangkan**.
- [ ] Fitur **Bulk Upload Foto → Auto Kode Produk (SKU) + Barcode + Cetak Label Massal** berjalan lancar.
- [ ] Halaman **Keuangan & Keuntungan Bulanan** menampilkan omzet, HPP, pengeluaran, dan laba bersih per bulan secara akurat.
- [ ] Database & penyimpanan foto sudah berjalan penuh menggunakan **Supabase** (bukan lagi SQLite lokal).
