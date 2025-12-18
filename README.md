# 📦 Inventory Tracker

Professional product inventory management system with **concurrency handling**, **reporting API**, **server-side pagination**, and **CSV export**.

## Features

- **Concurrency-Safe Stock Updates** - Dual locking strategy (pessimistic + optimistic) prevents race conditions
- **Reporting API** - Total inventory value grouped by category
- **Server-Side Pagination** - 20 products per page for performance
- **CSV Export** - Download inventory data
- **Dark/Light Mode** - Theme toggle with system preference support

## Tech Stack

- **Frontend**: Next.js 16, React 19, TailwindCSS 4
- **Backend**: Next.js API Routes, PostgreSQL 18
- **Database**: `pg` with connection pooling

## Quick Start

```bash
# Install dependencies
bun install

# Setup database (run in pgAdmin or psql)
psql -U postgres -d inventory_tracker -f scripts/schema.sql

# Start dev server
bun run dev
```

Visit: http://localhost:3000

## Concurrency Handling

Prevents race conditions when multiple users update the same product:

```sql
-- Pessimistic Locking
SELECT * FROM products WHERE id = $1 FOR UPDATE;

-- Optimistic Locking (version check)
UPDATE products SET quantity = $1, version = version + 1
WHERE id = $2 AND version = $3;
```

### Run Concurrency Tests

```bash
bun run scripts/test-concurrency.ts
```

## API Endpoints

| Endpoint                           | Description               |
| ---------------------------------- | ------------------------- |
| `GET /api/products`                | Paginated products        |
| `PATCH /api/products/:id/stock`    | Stock update with locking |
| `GET /api/reports/inventory-value` | Category value report     |
| `GET /api/products/export`         | CSV download              |

## Environment

Create `.env.local`:

```
DATABASE_URL=postgresql://postgres:root@localhost:5432/inventory_tracker
```

## License

MIT
