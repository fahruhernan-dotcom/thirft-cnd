# Thrift Shop Inventory and POS

A Next.js application for managing thrift shop inventory, point-of-sale transactions, and physical stock checks. The current database is SQLite, managed with Prisma.

## Database schema

The diagram below reflects [`prisma/schema.prisma`](./prisma/schema.prisma). The `type` and `grade` tables define the categories and condition grades used by each inventory item. Sales and stock checks record their line details in separate tables.

![Entity relationship diagram](./public/erd.png)

```mermaid
erDiagram
    type ||--o{ items : type_id
    grade ||--o{ items : grade_id
    items ||--o{ sales_detail : item_id
    sales ||--o{ sales_detail : sale_id
    items ||--o{ stock_check_detail : item_id
    stock_check ||--o{ stock_check_detail : stock_check_id

    type {
        int id PK
        string type_name UK
    }

    grade {
        int id PK
        string grade_name UK
    }

    items {
        int id PK
        int type_id FK
        int grade_id FK
        float price
        int stock
    }

    sales {
        int id PK
        datetime sold_at
        float total
    }

    sales_detail {
        int id PK
        int sale_id FK
        int item_id FK
        int qty
        float price_at_sale
        float subtotal
    }

    stock_check {
        int id PK
        datetime checked_at
        string checked_by "optional"
        string note "optional"
    }

    stock_check_detail {
        int id PK
        int stock_check_id FK
        int item_id FK
        int system_qty
        int actual_qty
        int difference
    }
```

### Tables

| Table | Purpose |
| --- | --- |
| `type` | Unique clothing types. |
| `grade` | Unique item condition grades. |
| `items` | Inventory and price for each unique type and grade pair. |
| `sales` | Sale transaction date and total. |
| `sales_detail` | Items sold, quantity, sale-time price, and subtotal. |
| `stock_check` | Stock-check date, optional auditor, and optional note. |
| `stock_check_detail` | System and counted quantities, with their difference. |

## Features

- Inventory management, including stock intake and price updates.
- POS checkout with stock validation and transactional stock deductions.
- Stock checks with an option to reconcile system stock to the physical count.
- Dashboard with inventory, sales, and stock-check metrics.

## Tech stack

- Next.js App Router, React, and TypeScript
- Tailwind CSS
- Prisma ORM with SQLite
- Lucide React icons

## Getting started

Install dependencies:

```bash
npm install
```

Create or update the SQLite database from the Prisma schema and seed the initial types, grades, and inventory:

```bash
npm run db:push
npm run db:seed
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The current database is a local SQLite file (`prisma/dev.db`). A local SQLite file is not suitable for persistent production data on Vercel's serverless filesystem; use a production database with persistent storage before relying on a Vercel deployment for live inventory.
