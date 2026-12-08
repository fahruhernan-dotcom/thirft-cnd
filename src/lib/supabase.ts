import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
  },
});

export interface TypeDTO {
  id: number;
  typeName: string;
  createdAt?: string;
}

export interface GradeDTO {
  id: number;
  gradeName: string;
  sortOrder: number;
  isDefault: boolean;
  createdAt?: string;
}

export interface ItemDTO {
  id: number;
  sku: string | null;
  barcode: string | null;
  typeId: number;
  gradeId: number;
  baleBatchId: number | null;
  name: string | null;
  imageUrl: string | null;
  costPrice: number;
  price: number;
  stock: number;
  createdAt?: string;
  updatedAt?: string;
  type: TypeDTO;
  grade: GradeDTO;
}

export interface SaleDetailDTO {
  id: number;
  saleId: number;
  itemId: number;
  qty: number;
  priceAtSale: number;
  costAtSale: number;
  subtotal: number;
  item?: {
    id?: number;
    sku?: string | null;
    barcode?: string | null;
    name?: string | null;
    imageUrl?: string | null;
    type: { id?: number; typeName: string };
    grade: { id?: number; gradeName: string };
  };
}

export interface SaleDTO {
  id: number;
  receiptNo: string | null;
  soldAt: string;
  total: number;
  paymentMethod: "cash" | "qris" | "transfer" | "debit";
  paidAmount: number;
  changeAmount: number;
  note: string | null;
  salesDetails: SaleDetailDTO[];
}

export interface ExpenseDTO {
  id: number;
  expenseDate: string;
  category: string;
  description: string;
  amount: number;
  baleBatchId: number | null;
  createdAt: string;
}

export interface StockCheckDetailDTO {
  id: number;
  stockCheckId: number;
  itemId: number;
  systemQty: number;
  actualQty: number;
  difference: number;
  item: {
    id?: number;
    sku?: string | null;
    name?: string | null;
    type: { id?: number; typeName: string };
    grade: { id?: number; gradeName: string };
  };
}

export interface StockCheckDTO {
  id: number;
  checkedAt: string;
  checkedBy: string | null;
  note: string | null;
  stockCheckDetails: StockCheckDetailDTO[];
}

// Raw row mappers (handles PostgREST snake_case & NUMERIC coercion)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapTypeRow(row: any): TypeDTO {
  return {
    id: Number(row.id),
    typeName: row.type_name,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapGradeRow(row: any): GradeDTO {
  return {
    id: Number(row.id),
    gradeName: row.grade_name,
    sortOrder: Number(row.sort_order ?? 10),
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapItemRow(row: any): ItemDTO {
  return {
    id: Number(row.id),
    sku: row.sku ?? null,
    barcode: row.barcode ?? null,
    typeId: Number(row.type_id),
    gradeId: Number(row.grade_id),
    baleBatchId: row.bale_batch_id != null ? Number(row.bale_batch_id) : null,
    name: row.name ?? null,
    imageUrl: row.image_url ?? null,
    costPrice: Number(row.cost_price ?? 0),
    price: Number(row.price ?? 0),
    stock: Number(row.stock ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    type: row.types
      ? mapTypeRow(row.types)
      : { id: Number(row.type_id), typeName: "" },
    grade: row.grades
      ? mapGradeRow(row.grades)
      : {
          id: Number(row.grade_id),
          gradeName: "",
          sortOrder: 10,
          isDefault: false,
        },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapSaleRow(row: any): SaleDTO {
  return {
    id: Number(row.id),
    receiptNo: row.receipt_no ?? null,
    soldAt: row.sold_at,
    total: Number(row.total ?? 0),
    paymentMethod: row.payment_method ?? "cash",
    paidAmount: Number(row.paid_amount ?? 0),
    changeAmount: Number(row.change_amount ?? 0),
    note: row.note ?? null,
    salesDetails: Array.isArray(row.sales_detail)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ? row.sales_detail.map((sd: any) => ({
          id: Number(sd.id),
          saleId: Number(sd.sale_id),
          itemId: Number(sd.item_id),
          qty: Number(sd.qty),
          priceAtSale: Number(sd.price_at_sale ?? 0),
          costAtSale: Number(sd.cost_at_sale ?? 0),
          subtotal: Number(sd.subtotal ?? 0),
          item: sd.items
            ? {
                id: Number(sd.items.id),
                sku: sd.items.sku ?? null,
                barcode: sd.items.barcode ?? null,
                name: sd.items.name ?? null,
                imageUrl: sd.items.image_url ?? null,
                type: sd.items.types
                  ? {
                      id: Number(sd.items.types.id),
                      typeName: sd.items.types.type_name,
                    }
                  : { typeName: "" },
                grade: sd.items.grades
                  ? {
                      id: Number(sd.items.grades.id),
                      gradeName: sd.items.grades.grade_name,
                    }
                  : { gradeName: "" },
              }
            : undefined,
        }))
      : [],
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapStockCheckRow(row: any): StockCheckDTO {
  return {
    id: Number(row.id),
    checkedAt: row.checked_at,
    checkedBy: row.checked_by ?? null,
    note: row.note ?? null,
    stockCheckDetails: Array.isArray(row.stock_check_detail)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ? row.stock_check_detail.map((d: any) => ({
          id: Number(d.id),
          stockCheckId: Number(d.stock_check_id),
          itemId: Number(d.item_id),
          systemQty: Number(d.system_qty),
          actualQty: Number(d.actual_qty),
          difference: Number(d.difference),
          item: d.items
            ? {
                id: Number(d.items.id),
                sku: d.items.sku ?? null,
                name: d.items.name ?? null,
                type: d.items.types
                  ? {
                      id: Number(d.items.types.id),
                      typeName: d.items.types.type_name,
                    }
                  : { typeName: "" },
                grade: d.items.grades
                  ? {
                      id: Number(d.items.grades.id),
                      gradeName: d.items.grades.grade_name,
                    }
                  : { gradeName: "" },
              }
            : { type: { typeName: "" }, grade: { gradeName: "" } },
        }))
      : [],
  };
}
