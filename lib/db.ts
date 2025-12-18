import { Pool, PoolClient } from "pg";

// Database connection configuration
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres:root@localhost:5432/inventory_tracker",
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // Return an error after 2 seconds if connection fails
});

// Log pool errors
pool.on("error", (err) => {
  console.error("Unexpected error on idle client", err);
  process.exit(-1);
});

/**
 * Execute a query with automatic connection handling
 */
export async function query<T = unknown>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

/**
 * Get a single result from a query
 */
export async function queryOne<T = unknown>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const result = await pool.query(text, params);
  return (result.rows[0] as T) || null;
}

/**
 * Get a client from the pool for transaction handling
 * IMPORTANT: Always release the client when done!
 */
export async function getClient(): Promise<PoolClient> {
  return await pool.connect();
}

/**
 * Execute a function within a transaction
 * Handles BEGIN, COMMIT, and ROLLBACK automatically
 */
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getClient();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Execute a SELECT ... FOR UPDATE query for pessimistic locking
 * This locks the row until the transaction is committed
 */
export async function selectForUpdate<T>(
  client: PoolClient,
  table: string,
  id: number
): Promise<T | null> {
  const result = await client.query(
    `SELECT * FROM ${table} WHERE id = $1 FOR UPDATE`,
    [id]
  );
  return (result.rows[0] as T) || null;
}

export default pool;
