import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { CategoryReport, InventoryReport } from '@/lib/types';

interface RawCategoryReport {
  category: string;
  total_value: string;
  total_quantity: string;
  product_count: string;
}

/**
 * GET /api/reports/inventory-value
 * 
 * Returns the total inventory value grouped by category.
 * Formula: Total Value = SUM(quantity × price) for each category
 */
export async function GET() {
  try {
    // Query to calculate inventory value by category
    const categoryData = await query<RawCategoryReport>(
      `SELECT 
        category,
        ROUND(SUM(quantity * price)::numeric, 2) as total_value,
        SUM(quantity) as total_quantity,
        COUNT(*) as product_count
      FROM products
      GROUP BY category
      ORDER BY SUM(quantity * price) DESC`
    );

    // Convert string values to numbers
    const categories: CategoryReport[] = categoryData.map((row) => ({
      category: row.category,
      total_value: parseFloat(row.total_value),
      total_quantity: parseInt(row.total_quantity, 10),
      product_count: parseInt(row.product_count, 10),
    }));

    // Calculate summary totals
    const summary = categories.reduce(
      (acc, cat) => ({
        total_value: acc.total_value + cat.total_value,
        total_quantity: acc.total_quantity + cat.total_quantity,
        total_products: acc.total_products + cat.product_count,
        category_count: acc.category_count + 1,
      }),
      {
        total_value: 0,
        total_quantity: 0,
        total_products: 0,
        category_count: 0,
      }
    );

    // Round the total value
    summary.total_value = Math.round(summary.total_value * 100) / 100;

    const report: InventoryReport = {
      categories,
      summary,
      generated_at: new Date().toISOString(),
    };

    return NextResponse.json(report);
  } catch (error) {
    console.error('Error generating inventory report:', error);
    return NextResponse.json(
      { error: 'Failed to generate inventory report' },
      { status: 500 }
    );
  }
}
