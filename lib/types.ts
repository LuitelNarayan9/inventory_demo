// Product type definitions

export interface Product {
  id: number;
  name: string;
  sku: string;
  description: string | null;
  category: string;
  quantity: number;
  price: number;
  version: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateProductInput {
  name: string;
  sku: string;
  description?: string;
  category: string;
  quantity: number;
  price: number;
}

export interface UpdateProductInput {
  name?: string;
  sku?: string;
  description?: string;
  category?: string;
  quantity?: number;
  price?: number;
}

export interface StockUpdateInput {
  change: number; // Positive for increase, negative for decrease
  version: number; // Required for optimistic locking
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface CategoryReport {
  category: string;
  total_value: number;
  total_quantity: number;
  product_count: number;
}

export interface InventoryReport {
  categories: CategoryReport[];
  summary: {
    total_value: number;
    total_quantity: number;
    total_products: number;
    category_count: number;
  };
  generated_at: string;
}

// Error types for concurrency handling
export class ConcurrencyError extends Error {
  constructor(
    message: string,
    public readonly currentVersion: number,
    public readonly attemptedVersion: number
  ) {
    super(message);
    this.name = 'ConcurrencyError';
  }
}

export class InsufficientStockError extends Error {
  constructor(
    message: string,
    public readonly available: number,
    public readonly requested: number
  ) {
    super(message);
    this.name = 'InsufficientStockError';
  }
}
