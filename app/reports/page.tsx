'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface CategoryReport {
  category: string;
  total_value: number;
  total_quantity: number;
  product_count: number;
}

interface InventoryReport {
  categories: CategoryReport[];
  summary: {
    total_value: number;
    total_quantity: number;
    total_products: number;
    category_count: number;
  };
  generated_at: string;
}

const categoryColors: Record<string, string> = {
  'Electronics': '#3b82f6',
  'Clothing': '#a855f7',
  'Food & Beverages': '#f59e0b',
  'Home & Garden': '#22c55e',
  'Sports & Outdoors': '#ef4444',
};

export default function ReportsPage() {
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

  const handleExportCategory = (category: string) => {
    window.location.href = `/api/products/export?category=${encodeURIComponent(category)}`;
  };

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

  // Calculate max value for the bar chart
  const maxValue = Math.max(...(report?.categories.map((c) => c.total_value) || [1]));

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Inventory Reports</h1>
          <p className="text-muted-foreground mt-1">
            Total inventory value analysis by category
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/products" className="btn btn-secondary">
            View Products
          </Link>
          <a href="/api/products/export" className="btn btn-primary">
            📥 Export All
          </a>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="stat-card bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
          <div className="stat-value text-blue-500">
            ${report?.summary.total_value.toLocaleString()}
          </div>
          <div className="stat-label">Total Inventory Value</div>
        </div>
        <div className="stat-card bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
          <div className="stat-value text-green-500">
            {report?.summary.total_products.toLocaleString()}
          </div>
          <div className="stat-label">Total Products</div>
        </div>
        <div className="stat-card bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
          <div className="stat-value text-purple-500">
            {report?.summary.total_quantity.toLocaleString()}
          </div>
          <div className="stat-label">Total Units</div>
        </div>
        <div className="stat-card bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
          <div className="stat-value text-orange-500">
            {report?.summary.category_count}
          </div>
          <div className="stat-label">Categories</div>
        </div>
      </div>

      {/* Value Chart */}
      <div className="card mb-8">
        <h2 className="text-xl font-semibold mb-6">Inventory Value by Category</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Formula: Total Value = Σ (Quantity × Price) for each category
        </p>
        <div className="space-y-4">
          {report?.categories.map((cat) => {
            const percentage = (cat.total_value / maxValue) * 100;
            const color = categoryColors[cat.category] || '#6b7280';
            return (
              <div key={cat.category} className="group">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-medium">{cat.category}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-lg">
                      ${cat.total_value.toLocaleString()}
                    </span>
                    <span className="text-muted-foreground text-sm ml-2">
                      ({((cat.total_value / (report.summary.total_value || 1)) * 100).toFixed(1)}%)
                    </span>
                  </div>
                </div>
                <div className="h-8 bg-muted rounded-lg overflow-hidden">
                  <div
                    className="h-full transition-all duration-700 ease-out rounded-lg flex items-center justify-end pr-3"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: color,
                    }}
                  >
                    <span className="text-white text-xs font-medium">
                      {cat.product_count} products
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed Table */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Category Details</h2>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Category</th>
                <th className="text-center">Products</th>
                <th className="text-center">Total Quantity</th>
                <th className="text-center">Total Value</th>
                <th className="text-center">Avg Value/Product</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {report?.categories.map((cat) => {
                const avgValue = cat.total_value / (cat.product_count || 1);
                return (
                  <tr key={cat.category}>
                    <td>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: categoryColors[cat.category] || '#6b7280' }}
                        />
                        <span className="font-medium">{cat.category}</span>
                      </div>
                    </td>
                    <td className="text-center">{cat.product_count}</td>
                    <td className="text-center">{cat.total_quantity.toLocaleString()}</td>
                    <td className="text-center font-medium">
                      ${cat.total_value.toLocaleString()}
                    </td>
                    <td className="text-center text-muted-foreground">
                      ${avgValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </td>
                    <td className="text-center">
                      <button
                        onClick={() => handleExportCategory(cat.category)}
                        className="btn btn-secondary text-xs"
                      >
                        📥 Export
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted font-semibold">
                <td>Total</td>
                <td className="text-center">{report?.summary.total_products}</td>
                <td className="text-center">{report?.summary.total_quantity.toLocaleString()}</td>
                <td className="text-center">${report?.summary.total_value.toLocaleString()}</td>
                <td className="text-center text-muted-foreground">
                  ${((report?.summary.total_value || 0) / (report?.summary.total_products || 1)).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="text-xs text-muted-foreground mt-4">
          Report generated: {report?.generated_at ? new Date(report.generated_at).toLocaleString() : 'N/A'}
        </p>
      </div>
    </div>
  );
}
