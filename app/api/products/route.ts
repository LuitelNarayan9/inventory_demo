import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { Product, CreateProductInput, PaginatedResponse } from '@/lib/types';

// GET /api/products - List products with pagination
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const offset = (page - 1) * limit;

    // Build WHERE clause dynamically
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (category) {
      conditions.push(`category = $${paramIndex++}`);
      params.push(category);
    }

    if (search) {
      conditions.push(`(name ILIKE $${paramIndex} OR sku ILIKE $${paramIndex} OR description ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM products ${whereClause}`,
      params
    );
    const total = parseInt(countResult?.count || '0', 10);
    const totalPages = Math.ceil(total / limit);

    // Get paginated products
    const products = await query<Product>(
      `SELECT * FROM products ${whereClause} 
       ORDER BY created_at DESC 
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      [...params, limit, offset]
    );

    const response: PaginatedResponse<Product> = {
      data: products,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

// POST /api/products - Create a new product
export async function POST(request: NextRequest) {
  try {
    const body: CreateProductInput = await request.json();

    // Validate required fields
    if (!body.name || !body.sku || !body.category || body.price === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: name, sku, category, price' },
        { status: 400 }
      );
    }

    // Check for duplicate SKU
    const existing = await queryOne<Product>(
      'SELECT id FROM products WHERE sku = $1',
      [body.sku]
    );

    if (existing) {
      return NextResponse.json(
        { error: 'Product with this SKU already exists' },
        { status: 409 }
      );
    }

    const product = await queryOne<Product>(
      `INSERT INTO products (name, sku, description, category, quantity, price)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        body.name,
        body.sku,
        body.description || null,
        body.category,
        body.quantity || 0,
        body.price,
      ]
    );

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    console.error('Error creating product:', error);
    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    );
  }
}
