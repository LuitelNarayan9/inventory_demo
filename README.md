# 📦 Professional Product Inventory Tracker

A full-stack inventory management system built with **Next.js 16** and **PostgreSQL**, focusing on **concurrency handling**, **reporting**, and **data export**.

---

## Project Overview

This application manages product inventory with features designed for multi-user environments where simultaneous stock updates are common. The key technical focus is preventing race conditions when multiple managers update the same product's stock at the same time.

### Core Features

| Feature                      | Description                                  |
| ---------------------------- | -------------------------------------------- |
| **Concurrency-Safe Updates** | Dual locking prevents data corruption        |
| **Reporting API**            | Inventory value aggregation by category      |
| **Server-Side Pagination**   | 20 products per page for optimal performance |
| **CSV Export**               | Downloadable inventory data                  |

---

## Concurrency & Race Condition Handling

### The Problem

When two managers update the same product simultaneously without proper handling:

```
Manager A reads:  quantity = 100
Manager B reads:  quantity = 100
Manager A writes: quantity = 90  (sold 10)
Manager B writes: quantity = 120 (received 20) ← Overwrites A's change!

Result: 120 (should be 110) — Data Lost!
```

### The Solution: Two-Tier Locking Strategy

#### 1. Pessimistic Locking (`SELECT ... FOR UPDATE`)

Locks the database row immediately when reading, forcing other transactions to **wait** until the lock is released.

```sql
BEGIN;
SELECT * FROM products WHERE id = 1 FOR UPDATE;
-- Row is now LOCKED — other transactions must wait
UPDATE products SET quantity = quantity - 10 WHERE id = 1;
COMMIT;
-- Lock released
```

#### 2. Optimistic Locking (Version Column)

Each product has a `version` column. Before updating, we verify the version hasn't changed since reading.

```sql
UPDATE products
SET quantity = 90, version = version + 1
WHERE id = 1 AND version = 3
RETURNING *;

-- If 0 rows affected → Someone else modified it → Return 409 Conflict
```

### Combined Flow

1. Client sends: `{ change: -10, version: 3 }`
2. Server starts transaction
3. `SELECT ... FOR UPDATE` locks the row
4. Check if `version === 3`
   - ✅ Match: Apply update, increment version
   - ❌ Mismatch: Return 409 Conflict with current data
5. Commit transaction, release lock

### Test Results

Running `bun run scripts/test-concurrency.ts` with 10 simultaneous update requests:

```
Results:
  Successful updates: 1
  Conflicts: 9

✓ Only 1 of 10 concurrent requests succeeded
✓ The locking mechanism perfectly serialized updates
```

---

## API Endpoints

### Products API

| Method   | Endpoint                        | Description                           |
| -------- | ------------------------------- | ------------------------------------- |
| `GET`    | `/api/products?page=1&limit=20` | Paginated product list with filtering |
| `POST`   | `/api/products`                 | Create new product                    |
| `GET`    | `/api/products/:id`             | Get single product                    |
| `PUT`    | `/api/products/:id`             | Update product details                |
| `DELETE` | `/api/products/:id`             | Delete product                        |

### Stock Update API (Concurrency-Safe)

```
PATCH /api/products/:id/stock
Body: { "change": -5, "version": 3 }
```

**Responses:**

- `200 OK` — Stock updated successfully
- `409 Conflict` — Version mismatch, includes current data for retry

### Reporting API

```
GET /api/reports/inventory-value
```

Returns inventory value grouped by category:

```json
{
  "categories": [
    { "category": "Electronics", "total_value": 275547.25, "product_count": 7 },
    { "category": "Clothing", "total_value": 89643.5, "product_count": 6 }
  ],
  "summary": {
    "total_value": 598510.25,
    "total_products": 30,
    "category_count": 5
  }
}
```

**SQL Query:**

```sql
SELECT
  category,
  SUM(quantity * price) as total_value,
  COUNT(*) as product_count
FROM products
GROUP BY category
ORDER BY total_value DESC;
```

---

## CSV Export

### Endpoint

```
GET /api/products/export
GET /api/products/export?category=Electronics
```

### Response

Returns a downloadable CSV file with headers:

```csv
ID,Name,SKU,Description,Category,Quantity,Price,Total Value,Version,Created At,Updated At
1,"MacBook Pro 14"",ELEC-001,"Apple M3...",Electronics,25,1999.99,49999.75,1,...
```

### Implementation

- Generates CSV server-side with proper escaping
- Sets `Content-Disposition: attachment` header for download
- Optionally filters by category
- Includes calculated `Total Value` column (Quantity × Price)

---

## Database Schema

```sql
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    version INTEGER NOT NULL DEFAULT 1,  -- For optimistic locking
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_created_at ON products(created_at DESC);
```

---

## Tech Stack

- **Frontend**: Next.js 16, React 19, TailwindCSS 4
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL 18 with `pg` driver
- **Concurrency**: Transaction-based locking with version control
