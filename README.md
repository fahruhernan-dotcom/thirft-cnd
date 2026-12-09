# Thrift Shop Inventory and POS

A Next.js application for thrift shop inventory, bale intake, point-of-sale transactions, stock checks, and monthly financial reporting. The application uses Supabase PostgreSQL and Supabase Storage.

## Database schema

This ER diagram is based on the current database migration in [`supabase/migrations/001_initial_thrift_schema.sql`](./supabase/migrations/001_initial_thrift_schema.sql). Optional foreign keys are marked nullable.

```mermaid
erDiagram
    types ||--o{ bale_batches : type_id
    types ||--o{ items : type_id
    grades ||--o{ bale_sort_items : grade_id
    grades ||--o{ items : grade_id
    bale_batches ||--o{ bale_sort_items : batch_id
    bale_batches o|--o{ items : bale_batch_id
    bale_batches o|--o{ expenses : bale_batch_id
    sales ||--o{ sales_detail : sale_id
    items ||--o{ sales_detail : item_id
    stock_check ||--o{ stock_check_detail : stock_check_id
    items ||--o{ stock_check_detail : item_id

    types {
        bigint id PK
        varchar type_name UK
        timestamptz created_at
    }

    grades {
        bigint id PK
        varchar grade_name UK
        int sort_order
        boolean is_default
        timestamptz created_at
    }

    bale_batches {
        bigint id PK
        varchar batch_code UK
        bigint type_id FK
        int bale_count
        numeric cost_per_bale
        numeric total_cost
        int total_pcs
        numeric avg_unit_cost
        timestamptz opened_at
        text note "nullable"
        timestamptz created_at
    }

    bale_sort_items {
        bigint id PK
        bigint batch_id FK
        bigint grade_id FK
        int qty
        numeric selling_price
        numeric avg_unit_cost
    }

    items {
        bigint id PK
        varchar sku UK "nullable"
        varchar barcode UK "nullable"
        bigint type_id FK
        bigint grade_id FK
        bigint bale_batch_id FK "nullable"
        varchar name "nullable"
        text image_url "nullable"
        numeric cost_price
        numeric price
        int stock
        timestamptz created_at
        timestamptz updated_at
    }

    sales {
        bigint id PK
        varchar receipt_no UK "nullable"
        timestamptz sold_at
        numeric total
        varchar payment_method
        numeric paid_amount
        numeric change_amount
        text note "nullable"
    }

    sales_detail {
        bigint id PK
        bigint sale_id FK
        bigint item_id FK
        int qty
        numeric price_at_sale
        numeric cost_at_sale
        numeric subtotal
    }

    expenses {
        bigint id PK
        date expense_date
        varchar category
        text description
        numeric amount
        bigint bale_batch_id FK "nullable"
        timestamptz created_at
    }

    stock_check {
        bigint id PK
        timestamptz checked_at
        varchar checked_by "nullable"
        text note "nullable"
    }

    stock_check_detail {
        bigint id PK
        bigint stock_check_id FK
        bigint item_id FK
        int system_qty
        int actual_qty
        int difference
    }
```

### Tables

| Table | Purpose |
| --- | --- |
| `types`, `grades` | Clothing types and condition grades. |
| `bale_batches`, `bale_sort_items` | Bale intake batches, cost details, and quantities sorted by grade. |
| `items` | Product catalog, SKU/barcode, cost and selling prices, and current stock. |
| `sales`, `sales_detail` | Sale totals and line items with sale-time price and cost snapshots. |
| `expenses` | Operating expenses, optionally linked to a bale batch. |
| `stock_check`, `stock_check_detail` | Physical stock counts, recorded differences, and optional reconciliation. |

Product photos are stored in the `product-images` Supabase Storage bucket configured by the second migration.

## Features

- Record one or more bales, sort quantities by grade, update stock and average cost, and optionally record the bale purchase as an expense.
- Manage catalog products, including bulk photo upload and SKU/barcode generation and label printing.
- Process POS sales with supported payment methods, cash change calculation, and stock validation.
- Record physical stock checks and optionally reconcile the system quantities.
- View dashboard metrics and monthly revenue, cost of goods sold, expenses, and profit.

## Tech stack

- Next.js App Router, React, and TypeScript
- Supabase PostgreSQL, Supabase Storage, and `@supabase/supabase-js`
- Tailwind CSS, Radix UI, Lucide React, Recharts, and JsBarcode

## Getting started

Install dependencies:

```bash
npm install
```

Create a `.env.local` file using `.env.example` and set your Supabase project URL and anon/publishable key:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

In the Supabase SQL Editor, run the migrations in order:

1. [`supabase/migrations/001_initial_thrift_schema.sql`](./supabase/migrations/001_initial_thrift_schema.sql)
2. [`supabase/migrations/002_storage_and_rpc_functions.sql`](./supabase/migrations/002_storage_and_rpc_functions.sql)

Optionally run [`supabase/seed.sql`](./supabase/seed.sql) to insert the initial clothing types and grades.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For Vercel, add the same two environment variables to the project's Environment Variables settings and redeploy. The migrations currently create permissive demo row-level security policies; replace them with appropriate access policies before using real business data.
