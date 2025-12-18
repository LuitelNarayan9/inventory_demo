import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { Product } from '@/lib/types';

/**
 * GET /api/products/export
 * 
 * Exports all products (or filtered by category) as a CSV file.
 * Supports optional category filtering via query parameter.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get('category');

    // Build query with optional category filter
    let sql = `SELECT id, name, sku, description, category, quantity, price, 
               ROUND((quantity * price)::numeric, 2) as total_value,
               version, created_at, updated_at 
               FROM products`;
    const params: string[] = [];

    if (category) {
      sql += ' WHERE category = $1';
      params.push(category);
    }

    sql += ' ORDER BY category, name';

    const products = await query<Product & { total_value: number }>(sql, params);

    // Generate CSV content
    const headers = [
      'ID',
      'Name',
      'SKU',
      'Description',
      'Category',
      'Quantity',
      'Price',
      'Total Value',
      'Version',
      'Created At',
      'Updated At',
    ];

    const csvRows = [headers.join(',')];

    for (const product of products) {
      const row = [
        product.id,
        `"${(product.name || '').replace(/"/g, '""')}"`,
        product.sku,
        `"${(product.description || '').replace(/"/g, '""')}"`,
        product.category,
        product.quantity,
        product.price,
        product.total_value,
        product.version,
        product.created_at,
        product.updated_at,
      ];
      csvRows.push(row.join(','));
    }

    const csvContent = csvRows.join('\n');

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = category
      ? `products_${category.toLowerCase().replace(/\s+/g, '_')}_${timestamp}.csv`
      : `products_all_${timestamp}.csv`;

    // Return CSV response with proper headers
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('Error exporting products:', error);
    return NextResponse.json(
      { error: 'Failed to export products' },
      { status: 500 }
    );
  }
}
