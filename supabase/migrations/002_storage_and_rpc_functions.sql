-- 1. Storage bucket for product images
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_select'
  ) THEN
    CREATE POLICY "product_images_select" ON storage.objects
      FOR SELECT TO anon, authenticated USING (bucket_id = 'product-images');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_insert'
  ) THEN
    CREATE POLICY "product_images_insert" ON storage.objects
      FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'product-images');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_update'
  ) THEN
    CREATE POLICY "product_images_update" ON storage.objects
      FOR UPDATE TO anon, authenticated USING (bucket_id = 'product-images') WITH CHECK (bucket_id = 'product-images');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'product_images_delete'
  ) THEN
    CREATE POLICY "product_images_delete" ON storage.objects
      FOR DELETE TO anon, authenticated USING (bucket_id = 'product-images');
  END IF;
END $$;

-- 2. RPC: process_bale_intake
CREATE OR REPLACE FUNCTION public.process_bale_intake(
  p_batch_code text,
  p_type_id bigint,
  p_bale_count int,
  p_cost_per_bale numeric,
  p_total_cost numeric,
  p_opened_at timestamptz,
  p_note text,
  p_record_expense boolean,
  p_lines jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_total_pcs int := 0;
  v_total_cost numeric(14,2);
  v_cost_per_bale numeric(14,2);
  v_avg_unit_cost numeric(14,2) := 0;
  v_batch_id bigint;
  v_line jsonb;
  v_qty int;
  v_selling_price numeric(14,2);
  v_grade_id bigint;
  v_new_grade_name text;
  v_item RECORD;
  v_new_stock int;
  v_new_cost numeric(14,2);
  v_opened_at timestamptz;
BEGIN
  IF p_bale_count IS NULL OR p_bale_count < 1 THEN
    RAISE EXCEPTION 'Jumlah bal minimal 1';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.types WHERE id = p_type_id) THEN
    RAISE EXCEPTION 'Jenis pakaian (type_id %) tidak ditemukan', p_type_id;
  END IF;

  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' THEN
    RAISE EXCEPTION 'Daftar sortir grade tidak valid';
  END IF;

  SELECT COALESCE(SUM((elem->>'qty')::int), 0)
  INTO v_total_pcs
  FROM jsonb_array_elements(p_lines) AS elem
  WHERE COALESCE((elem->>'qty')::int, 0) > 0;

  IF v_total_pcs <= 0 THEN
    RAISE EXCEPTION 'Minimal ada 1 grade dengan jumlah (qty) lebih dari 0';
  END IF;

  v_total_cost := GREATEST(0, COALESCE(p_total_cost, 0));
  v_cost_per_bale := CASE
    WHEN COALESCE(p_cost_per_bale, 0) > 0 THEN p_cost_per_bale
    ELSE ROUND(v_total_cost / p_bale_count, 2)
  END;
  v_avg_unit_cost := ROUND(v_total_cost / v_total_pcs, 2);
  v_opened_at := COALESCE(p_opened_at, now());

  INSERT INTO public.bale_batches (
    batch_code, type_id, bale_count, cost_per_bale, total_cost, total_pcs, avg_unit_cost, opened_at, note
  ) VALUES (
    trim(p_batch_code), p_type_id, p_bale_count, v_cost_per_bale, v_total_cost, v_total_pcs, v_avg_unit_cost, v_opened_at, NULLIF(trim(COALESCE(p_note, '')), '')
  )
  RETURNING id INTO v_batch_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines)
  LOOP
    v_qty := COALESCE((v_line->>'qty')::int, 0);
    IF v_qty <= 0 THEN
      CONTINUE;
    END IF;

    v_selling_price := GREATEST(0, COALESCE((v_line->>'sellingPrice')::numeric, 0));
    v_grade_id := NULLIF((v_line->>'gradeId')::bigint, 0);
    v_new_grade_name := NULLIF(trim(COALESCE(v_line->>'newGradeName', '')), '');

    IF v_grade_id IS NULL THEN
      IF v_new_grade_name IS NULL THEN
        RAISE EXCEPTION 'Grade harus dipilih atau diisi nama grade baru';
      END IF;
      INSERT INTO public.grades (grade_name, sort_order, is_default)
      VALUES (v_new_grade_name, 20, false)
      ON CONFLICT (grade_name) DO UPDATE SET grade_name = EXCLUDED.grade_name
      RETURNING id INTO v_grade_id;
    END IF;

    INSERT INTO public.bale_sort_items (
      batch_id, grade_id, qty, selling_price, avg_unit_cost
    ) VALUES (
      v_batch_id, v_grade_id, v_qty, v_selling_price, v_avg_unit_cost
    );

    SELECT id, stock, cost_price
    INTO v_item
    FROM public.items
    WHERE type_id = p_type_id AND grade_id = v_grade_id AND sku IS NULL
    ORDER BY id ASC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      v_new_stock := v_item.stock + v_qty;
      v_new_cost := CASE
        WHEN v_new_stock > 0 THEN ROUND(((v_item.stock * v_item.cost_price) + (v_qty * v_avg_unit_cost)) / v_new_stock, 2)
        ELSE v_avg_unit_cost
      END;

      UPDATE public.items
      SET stock = v_new_stock,
          cost_price = v_new_cost,
          price = CASE WHEN v_selling_price > 0 THEN v_selling_price ELSE price END,
          bale_batch_id = v_batch_id,
          updated_at = now()
      WHERE id = v_item.id;
    ELSE
      INSERT INTO public.items (
        type_id, grade_id, bale_batch_id, cost_price, price, stock
      ) VALUES (
        p_type_id, v_grade_id, v_batch_id, v_avg_unit_cost, v_selling_price, v_qty
      );
    END IF;
  END LOOP;

  IF COALESCE(p_record_expense, true) AND v_total_cost > 0 THEN
    INSERT INTO public.expenses (
      expense_date, category, description, amount, bale_batch_id
    ) VALUES (
      (v_opened_at AT TIME ZONE 'Asia/Jakarta')::date,
      'kulakan_bal',
      'Buka Bal ' || trim(p_batch_code) || ' (' || p_bale_count || ' bal)',
      v_total_cost,
      v_batch_id
    );
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id', b.id,
      'batchCode', b.batch_code,
      'typeId', b.type_id,
      'baleCount', b.bale_count,
      'costPerBale', b.cost_per_bale,
      'totalCost', b.total_cost,
      'totalPcs', b.total_pcs,
      'avgUnitCost', b.avg_unit_cost,
      'openedAt', b.opened_at,
      'note', b.note
    )
    FROM public.bale_batches b
    WHERE b.id = v_batch_id
  );
END;
$$;

-- 3. RPC: process_sale
CREATE OR REPLACE FUNCTION public.process_sale(
  p_items jsonb,
  p_payment_method text DEFAULT 'cash',
  p_paid_amount numeric DEFAULT 0,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_elem jsonb;
  v_item_id bigint;
  v_qty int;
  v_item RECORD;
  v_total numeric(14,2) := 0;
  v_paid numeric(14,2);
  v_change numeric(14,2);
  v_method text;
  v_sale_id bigint;
  v_receipt_no text;
  v_result jsonb;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang tidak boleh kosong.';
  END IF;

  v_method := COALESCE(NULLIF(trim(p_payment_method), ''), 'cash');
  IF v_method NOT IN ('cash', 'qris', 'transfer', 'debit') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid: %', v_method;
  END IF;

  FOR v_elem IN
    SELECT value FROM jsonb_array_elements(p_items) ORDER BY (value->>'itemId')::bigint
  LOOP
    v_item_id := (v_elem->>'itemId')::bigint;
    v_qty := COALESCE((v_elem->>'qty')::int, 0);

    IF v_item_id IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Item atau jumlah tidak valid dalam keranjang.';
    END IF;

    SELECT i.id, i.price, i.cost_price, i.stock, i.name, t.type_name, g.grade_name
    INTO v_item
    FROM public.items i
    JOIN public.types t ON t.id = i.type_id
    JOIN public.grades g ON g.id = i.grade_id
    WHERE i.id = v_item_id
    FOR UPDATE OF i;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk ID % tidak ditemukan.', v_item_id;
    END IF;

    IF v_item.stock < v_qty THEN
      RAISE EXCEPTION 'Stok tidak cukup untuk "% (%)" (tersedia: %, diminta: %).',
        COALESCE(v_item.name, v_item.type_name), v_item.grade_name, v_item.stock, v_qty;
    END IF;

    v_total := v_total + (v_item.price * v_qty);
  END LOOP;

  IF v_method = 'cash' THEN
    v_paid := COALESCE(p_paid_amount, 0);
    IF v_paid < v_total THEN
      RAISE EXCEPTION 'Uang dibayar kurang dari total tagihan (Total: %, Dibayar: %).', v_total, v_paid;
    END IF;
    v_change := v_paid - v_total;
  ELSE
    v_paid := v_total;
    v_change := 0;
  END IF;

  INSERT INTO public.sales (
    sold_at, total, payment_method, paid_amount, change_amount, note
  ) VALUES (
    now(), v_total, v_method, v_paid, v_change, NULLIF(trim(COALESCE(p_note, '')), '')
  )
  RETURNING id INTO v_sale_id;

  v_receipt_no := 'INV-' || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || lpad(v_sale_id::text, 4, '0');

  UPDATE public.sales
  SET receipt_no = v_receipt_no
  WHERE id = v_sale_id;

  FOR v_elem IN
    SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_item_id := (v_elem->>'itemId')::bigint;
    v_qty := (v_elem->>'qty')::int;

    SELECT price, cost_price INTO v_item FROM public.items WHERE id = v_item_id;

    INSERT INTO public.sales_detail (
      sale_id, item_id, qty, price_at_sale, cost_at_sale, subtotal
    ) VALUES (
      v_sale_id, v_item_id, v_qty, v_item.price, v_item.cost_price, (v_item.price * v_qty)
    );

    UPDATE public.items
    SET stock = stock - v_qty,
        updated_at = now()
    WHERE id = v_item_id;
  END LOOP;

  SELECT jsonb_build_object(
    'id', s.id,
    'receiptNo', s.receipt_no,
    'soldAt', s.sold_at,
    'total', s.total,
    'paymentMethod', s.payment_method,
    'paidAmount', s.paid_amount,
    'changeAmount', s.change_amount,
    'note', s.note,
    'salesDetails', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', sd.id,
          'saleId', sd.sale_id,
          'itemId', sd.item_id,
          'qty', sd.qty,
          'priceAtSale', sd.price_at_sale,
          'costAtSale', sd.cost_at_sale,
          'subtotal', sd.subtotal,
          'item', jsonb_build_object(
            'id', i.id,
            'sku', i.sku,
            'barcode', i.barcode,
            'name', i.name,
            'imageUrl', i.image_url,
            'price', i.price,
            'costPrice', i.cost_price,
            'stock', i.stock,
            'type', jsonb_build_object('id', t.id, 'typeName', t.type_name),
            'grade', jsonb_build_object('id', g.id, 'gradeName', g.grade_name)
          )
        )
      )
      FROM public.sales_detail sd
      JOIN public.items i ON i.id = sd.item_id
      JOIN public.types t ON t.id = i.type_id
      JOIN public.grades g ON g.id = i.grade_id
      WHERE sd.sale_id = s.id
    ), '[]'::jsonb)
  ) INTO v_result
  FROM public.sales s
  WHERE s.id = v_sale_id;

  RETURN v_result;
END;
$$;

-- 4. RPC: process_stock_check
CREATE OR REPLACE FUNCTION public.process_stock_check(
  p_checked_by text,
  p_note text,
  p_reconcile boolean,
  p_details jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_check_id bigint;
  v_elem jsonb;
  v_item_id bigint;
  v_actual_qty int;
  v_system_qty int;
  v_diff int;
  v_result jsonb;
BEGIN
  IF p_details IS NULL OR jsonb_typeof(p_details) <> 'array' OR jsonb_array_length(p_details) = 0 THEN
    RAISE EXCEPTION 'Detail audit stok tidak boleh kosong.';
  END IF;

  INSERT INTO public.stock_check (checked_at, checked_by, note)
  VALUES (
    now(),
    COALESCE(NULLIF(trim(COALESCE(p_checked_by, '')), ''), 'Auditor'),
    NULLIF(trim(COALESCE(p_note, '')), '')
  )
  RETURNING id INTO v_check_id;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_details)
  LOOP
    v_item_id := (v_elem->>'itemId')::bigint;
    v_actual_qty := GREATEST(0, COALESCE((v_elem->>'actualQty')::int, 0));

    SELECT stock INTO v_system_qty
    FROM public.items
    WHERE id = v_item_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk ID % tidak ditemukan.', v_item_id;
    END IF;

    v_diff := v_actual_qty - v_system_qty;

    INSERT INTO public.stock_check_detail (
      stock_check_id, item_id, system_qty, actual_qty, difference
    ) VALUES (
      v_check_id, v_item_id, v_system_qty, v_actual_qty, v_diff
    );

    IF COALESCE(p_reconcile, false) THEN
      UPDATE public.items
      SET stock = v_actual_qty,
          updated_at = now()
      WHERE id = v_item_id;
    END IF;
  END LOOP;

  SELECT jsonb_build_object(
    'id', sc.id,
    'checkedAt', sc.checked_at,
    'checkedBy', sc.checked_by,
    'note', sc.note,
    'stockCheckDetails', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', scd.id,
          'stockCheckId', scd.stock_check_id,
          'itemId', scd.item_id,
          'systemQty', scd.system_qty,
          'actualQty', scd.actual_qty,
          'difference', scd.difference,
          'item', jsonb_build_object(
            'id', i.id,
            'sku', i.sku,
            'name', i.name,
            'type', jsonb_build_object('id', t.id, 'typeName', t.type_name),
            'grade', jsonb_build_object('id', g.id, 'gradeName', g.grade_name)
          )
        )
      )
      FROM public.stock_check_detail scd
      JOIN public.items i ON i.id = scd.item_id
      JOIN public.types t ON t.id = i.type_id
      JOIN public.grades g ON g.id = i.grade_id
      WHERE scd.stock_check_id = sc.id
    ), '[]'::jsonb)
  ) INTO v_result
  FROM public.stock_check sc
  WHERE sc.id = v_check_id;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.process_bale_intake(text, bigint, int, numeric, numeric, timestamptz, text, boolean, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_sale(jsonb, text, numeric, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_stock_check(text, text, boolean, jsonb) TO anon, authenticated;
