-- 1. Master Jenis Pakaian
CREATE TABLE IF NOT EXISTS public.types (
  id BIGSERIAL PRIMARY KEY,
  type_name VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Master Grade
CREATE TABLE IF NOT EXISTS public.grades (
  id BIGSERIAL PRIMARY KEY,
  grade_name VARCHAR(50) NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 10,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Batch Buka Bal
CREATE TABLE IF NOT EXISTS public.bale_batches (
  id BIGSERIAL PRIMARY KEY,
  batch_code VARCHAR(50) NOT NULL UNIQUE,
  type_id BIGINT NOT NULL REFERENCES public.types(id) ON DELETE RESTRICT,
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
CREATE TABLE IF NOT EXISTS public.bale_sort_items (
  id BIGSERIAL PRIMARY KEY,
  batch_id BIGINT NOT NULL REFERENCES public.bale_batches(id) ON DELETE CASCADE,
  grade_id BIGINT NOT NULL REFERENCES public.grades(id) ON DELETE RESTRICT,
  qty INT NOT NULL CHECK (qty > 0),
  selling_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  avg_unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  CONSTRAINT unique_batch_grade UNIQUE (batch_id, grade_id)
);

-- 5. Katalog Item / Produk
CREATE TABLE IF NOT EXISTS public.items (
  id BIGSERIAL PRIMARY KEY,
  sku VARCHAR(64) UNIQUE,
  barcode VARCHAR(64) UNIQUE,
  type_id BIGINT NOT NULL REFERENCES public.types(id) ON DELETE RESTRICT,
  grade_id BIGINT NOT NULL REFERENCES public.grades(id) ON DELETE RESTRICT,
  bale_batch_id BIGINT REFERENCES public.bale_batches(id) ON DELETE SET NULL,
  name VARCHAR(150),
  image_url TEXT,
  cost_price NUMERIC(14,2) NOT NULL DEFAULT 0,
  price NUMERIC(14,2) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Transaksi Penjualan POS
CREATE TABLE IF NOT EXISTS public.sales (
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

-- 7. Detail Item Terjual
CREATE TABLE IF NOT EXISTS public.sales_detail (
  id BIGSERIAL PRIMARY KEY,
  sale_id BIGINT NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  item_id BIGINT NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
  qty INT NOT NULL CHECK (qty > 0),
  price_at_sale NUMERIC(14,2) NOT NULL,
  cost_at_sale NUMERIC(14,2) NOT NULL DEFAULT 0,
  subtotal NUMERIC(14,2) NOT NULL
);

-- 8. Pengeluaran Operasional Toko
CREATE TABLE IF NOT EXISTS public.expenses (
  id BIGSERIAL PRIMARY KEY,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category VARCHAR(50) NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  bale_batch_id BIGINT REFERENCES public.bale_batches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Stock Opname
CREATE TABLE IF NOT EXISTS public.stock_check (
  id BIGSERIAL PRIMARY KEY,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_by VARCHAR(100),
  note TEXT
);

CREATE TABLE IF NOT EXISTS public.stock_check_detail (
  id BIGSERIAL PRIMARY KEY,
  stock_check_id BIGINT NOT NULL REFERENCES public.stock_check(id) ON DELETE CASCADE,
  item_id BIGINT NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
  system_qty INT NOT NULL,
  actual_qty INT NOT NULL,
  difference INT NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_items_type_grade ON public.items(type_id, grade_id);
CREATE INDEX IF NOT EXISTS idx_items_barcode ON public.items(barcode);
CREATE INDEX IF NOT EXISTS idx_items_sku ON public.items(sku);
CREATE INDEX IF NOT EXISTS idx_sales_sold_at ON public.sales(sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_detail_sale_id ON public.sales_detail(sale_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_bale_batches_opened_at ON public.bale_batches(opened_at DESC);

-- Enable RLS & Demo Policies
ALTER TABLE public.types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bale_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bale_sort_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_detail ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_check ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_check_detail ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

CREATE POLICY "demo_all" ON public.types FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.grades FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.bale_batches FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.bale_sort_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.sales FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.sales_detail FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.expenses FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.stock_check FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "demo_all" ON public.stock_check_detail FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
