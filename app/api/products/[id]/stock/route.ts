import { NextRequest, NextResponse } from 'next/server';
import { withTransaction, selectForUpdate } from '@/lib/db';
import { Product, StockUpdateInput } from '@/lib/types';
import { PoolClient } from 'pg';

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * PATCH /api/products/:id/stock - Update stock with concurrency handling
 * 
 * This endpoint demonstrates TWO strategies for preventing race conditions:
 * 
 * 1. PESSIMISTIC LOCKING (SELECT ... FOR UPDATE):
 *    - Locks the row as soon as it's read
 *    - Other transactions wait until lock is released
 *    - Guaranteed to prevent conflicts but may cause blocking
 * 
 * 2. OPTIMISTIC LOCKING (Version column):
 *    - Checks if the version matches before updating
 *    - If version doesn't match, returns 409 Conflict
 *    - Client must refresh and retry
 * 
 * The client sends: { change: 10, version: 3 }
 *   - change: Positive to add stock, negative to remove
 *   - version: The version the client last saw (for optimistic locking)
 */
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const productId = parseInt(id, 10);
    const body: StockUpdateInput = await request.json();

    if (isNaN(productId)) {
      return NextResponse.json(
        { error: 'Invalid product ID' },
        { status: 400 }
      );
    }

    if (body.change === undefined || body.version === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: change, version' },
        { status: 400 }
      );
    }

    // Execute within a transaction
    const result = await withTransaction(async (client: PoolClient) => {
      // Step 1: PESSIMISTIC LOCKING
      // SELECT ... FOR UPDATE locks the row until transaction commits
      // Any other transaction trying to update this row will WAIT
      const product = await selectForUpdate<Product>(client, 'products', productId);

      if (!product) {
        return { error: 'Product not found', status: 404 };
      }

      // Step 2: OPTIMISTIC LOCKING
      // Check if the version matches what the client expects
      // If someone else updated the row, the version will be different
      if (product.version !== body.version) {
        return {
          error: 'Conflict detected: This product was modified by another user',
          status: 409,
          details: {
            yourVersion: body.version,
            currentVersion: product.version,
            currentQuantity: product.quantity,
            message: 'Please refresh and try again with the updated data',
          },
        };
      }

      // Step 3: Validate stock levels
      const newQuantity = product.quantity + body.change;

      if (newQuantity < 0) {
        return {
          error: 'Insufficient stock',
          status: 400,
          details: {
            available: product.quantity,
            requested: Math.abs(body.change),
            message: `Cannot remove ${Math.abs(body.change)} units. Only ${product.quantity} available.`,
          },
        };
      }

      // Step 4: Update with version increment
      // The version is incremented to invalidate any other pending updates
      const updateResult = await client.query(
        `UPDATE products 
         SET quantity = $1, version = version + 1 
         WHERE id = $2 
         RETURNING *`,
        [newQuantity, productId]
      );

      return { product: updateResult.rows[0], status: 200 };
    });

    // Handle transaction result
    if (result.error) {
      return NextResponse.json(
        {
          error: result.error,
          ...(result.details && { details: result.details }),
        },
        { status: result.status }
      );
    }

    return NextResponse.json({
      success: true,
      product: result.product,
      message: `Stock ${body.change >= 0 ? 'increased' : 'decreased'} by ${Math.abs(body.change)} units`,
    });
  } catch (error) {
    console.error('Error updating stock:', error);
    return NextResponse.json(
      { error: 'Failed to update stock' },
      { status: 500 }
    );
  }
}
