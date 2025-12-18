'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface InventoryReport {
  categories: {
    category: string;
    total_value: number;
    total_quantity: number;
    product_count: number;
  }[];
  summary: {
    total_value: number;
    total_quantity: number;
    total_products: number;
    category_count: number;
  };
  generated_at: string;
}

export default function Dashboard() {
  const [report, setReport] = useState<InventoryReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchReport() {
      try {
        const res = await fetch('/api/reports/inventory-value');
        if (!res.ok) throw new Error('Failed to fetch report');
        const data = await res.json();
        setReport(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    }
    fetchReport();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="spinner" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-error">
        <strong>Error:</strong> {error}
        <p className="mt-2 text-sm">Make sure your database is running and the schema has been applied.</p>
      </div>
    );
  }

  const categoryColors = ['badge-blue', 'badge-green', 'badge-yellow', 'badge-purple', 'badge-red'];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Overview of your inventory</p>
        </div>
        <div className="flex gap-3">
          <Link href="/products" className="btn btn-primary">
            View Products
          </Link>
          <Link href="/reports" className="btn btn-secondary">
            Full Reports
          </Link>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="stat-card">
          <div className="stat-value">
            ${report?.summary.total_value.toLocaleString()}
          </div>
          <div className="stat-label">Total Inventory Value</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {report?.summary.total_products.toLocaleString()}
          </div>
          <div className="stat-label">Total Products</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {report?.summary.total_quantity.toLocaleString()}
          </div>
          <div className="stat-label">Total Units in Stock</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {report?.summary.category_count}
          </div>
          <div className="stat-label">Categories</div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Inventory by Category</h2>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Category</th>
                <th className="text-right">Products</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Total Value</th>
                <th className="text-right">% of Total</th>
              </tr>
            </thead>
            <tbody>
              {report?.categories.map((cat, index) => {
                const percentage = ((cat.total_value / (report.summary.total_value || 1)) * 100).toFixed(1);
                return (
                  <tr key={cat.category}>
                    <td>
                      <span className={`badge ${categoryColors[index % categoryColors.length]}`}>
                        {cat.category}
                      </span>
                    </td>
                    <td className="text-left">{cat.product_count}</td>
                    <td className="text-left">{cat.total_quantity.toLocaleString()}</td>
                    <td className="text-left font-medium">
                      ${cat.total_value.toLocaleString()}
                    </td>
                    <td className="text-left">
                      <div className="flex items-center justify-end gap-2">
                        <div 
                          className="h-2 bg-primary rounded-full" 
                          style={{ width: `${Math.max(percentage as unknown as number, 5)}%`, maxWidth: '100px' }}
                        />
                        <span className="text-muted-foreground text-sm w-12 text-right">
                          {percentage}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground mt-4">
          Last updated: {report?.generated_at ? new Date(report.generated_at).toLocaleString() : 'N/A'}
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
        <Link href="/products?new=true" className="card hover:border-primary transition-colors">
          <h3 className="font-semibold mb-2">➕ Add New Product</h3>
          <p className="text-sm text-muted-foreground">Add a new item to your inventory</p>
        </Link>
        <Link href="/products" className="card hover:border-primary transition-colors">
          <h3 className="font-semibold mb-2">📦 Manage Stock</h3>
          <p className="text-sm text-muted-foreground">Update product quantities</p>
        </Link>
        <a href="/api/products/export" className="card hover:border-primary transition-colors">
          <h3 className="font-semibold mb-2">📥 Export to CSV</h3>
          <p className="text-sm text-muted-foreground">Download complete inventory</p>
        </a>
      </div>
    </div>
  );
}
