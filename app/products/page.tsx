'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';

interface Product {
  id: number;
  name: string;
  sku: string;
  description: string | null;
  category: string;
  quantity: number;
  price: number;
  version: number;
  created_at: string;
  updated_at: string;
}

interface PaginatedResponse {
  data: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

interface StockModalState {
  product: Product | null;
  change: number;
  loading: boolean;
  error: string | null;
}

interface ProductModalState {
  isOpen: boolean;
  product: Product | null;
  loading: boolean;
  error: string | null;
}

const CATEGORIES = ['Electronics', 'Clothing', 'Food & Beverages', 'Home & Garden', 'Sports & Outdoors'];
const categoryColors: Record<string, string> = {
  'Electronics': 'badge-blue',
  'Clothing': 'badge-purple',
  'Food & Beverages': 'badge-yellow',
  'Home & Garden': 'badge-green',
  'Sports & Outdoors': 'badge-red',
};

// Wrapper component with Suspense for useSearchParams
export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-20"><div className="spinner" /></div>}>
      <ProductsContent />
    </Suspense>
  );
}

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginatedResponse['pagination'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const currentPage = parseInt(searchParams.get('page') || '1', 10);

  // Stock Update Modal
  const [stockModal, setStockModal] = useState<StockModalState>({
    product: null,
    change: 0,
    loading: false,
    error: null,
  });

  // Product Modal (Add/Edit)
  const [productModal, setProductModal] = useState<ProductModalState>({
    isOpen: false,
    product: null,
    loading: false,
    error: null,
  });

  // Form state for new/edit product
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    description: '',
    category: CATEGORIES[0],
    quantity: 0,
    price: 0,
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', currentPage.toString());
      params.set('limit', '20');
      if (search) params.set('search', search);
      if (category) params.set('category', category);

      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch products');
      const data: PaginatedResponse = await res.json();
      setProducts(data.data);
      setPagination(data.pagination);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, category]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Clear success message after 3 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', page.toString());
    router.push(`/products?${params.toString()}`);
  };

  const handleSearch = () => {
    const params = new URLSearchParams();
    params.set('page', '1');
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    router.push(`/products?${params.toString()}`);
  };

  // Stock Update Functions
  const openStockModal = (product: Product) => {
    setStockModal({ product, change: 0, loading: false, error: null });
  };

  const closeStockModal = () => {
    setStockModal({ product: null, change: 0, loading: false, error: null });
  };

  const handleStockUpdate = async () => {
    if (!stockModal.product || stockModal.change === 0) return;

    setStockModal((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const res = await fetch(`/api/products/${stockModal.product.id}/stock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          change: stockModal.change,
          version: stockModal.product.version,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Handle concurrency conflict
        if (res.status === 409) {
          setStockModal((prev) => ({
            ...prev,
            loading: false,
            error: `Conflict: ${data.error}. Current quantity is ${data.details.currentQuantity}. Please try again.`,
            product: prev.product ? { ...prev.product, version: data.details.currentVersion, quantity: data.details.currentQuantity } : null,
          }));
          return;
        }
        throw new Error(data.error || 'Failed to update stock');
      }

      setSuccessMessage(data.message);
      closeStockModal();
      fetchProducts();
    } catch (err) {
      setStockModal((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'An error occurred',
      }));
    }
  };

  // Product Modal Functions
  const openProductModal = (product: Product | null = null) => {
    if (product) {
      setFormData({
        name: product.name,
        sku: product.sku,
        description: product.description || '',
        category: product.category,
        quantity: product.quantity,
        price: product.price,
      });
    } else {
      setFormData({
        name: '',
        sku: '',
        description: '',
        category: CATEGORIES[0],
        quantity: 0,
        price: 0,
      });
    }
    setProductModal({ isOpen: true, product, loading: false, error: null });
  };

  const closeProductModal = () => {
    setProductModal({ isOpen: false, product: null, loading: false, error: null });
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductModal((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const url = productModal.product
        ? `/api/products/${productModal.product.id}`
        : '/api/products';
      const method = productModal.product ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save product');
      }

      setSuccessMessage(productModal.product ? 'Product updated successfully' : 'Product created successfully');
      closeProductModal();
      fetchProducts();
    } catch (err) {
      setProductModal((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'An error occurred',
      }));
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;

    try {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete product');
      setSuccessMessage('Product deleted successfully');
      fetchProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product');
    }
  };

  const handleExportCSV = () => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    window.location.href = `/api/products/export?${params.toString()}`;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Products</h1>
          <p className="text-muted-foreground mt-1">
            Manage your inventory with {pagination?.total || 0} products
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleExportCSV} className="btn btn-secondary">
            📥 Export CSV
          </button>
          <button onClick={() => openProductModal()} className="btn btn-primary">
            ➕ Add Product
          </button>
        </div>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="alert alert-success mb-4">{successMessage}</div>
      )}

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium mb-1">Search</label>
            <input
              type="text"
              className="input"
              placeholder="Search by name, SKU, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <div className="w-48">
            <label className="block text-sm font-medium mb-1">Category</label>
            <select
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <button onClick={handleSearch} className="btn btn-primary">
            Search
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="alert alert-error mb-4">{error}</div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="spinner" />
        </div>
      ) : (
        <>
          {/* Products Table */}
          <div className="table-container mb-6">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th className="text-right">Quantity</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Value</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-muted-foreground">
                      No products found. Add your first product to get started.
                    </td>
                  </tr>
                ) : (
                  products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="font-medium">{product.name}</div>
                        {product.description && (
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {product.description}
                          </div>
                        )}
                      </td>
                      <td className="font-mono text-sm">{product.sku}</td>
                      <td>
                        <span className={`badge ${categoryColors[product.category] || 'badge-blue'}`}>
                          {product.category}
                        </span>
                      </td>
                      <td className="text-center">
                        <span className={product.quantity < 10 ? 'text-danger font-medium' : ''}>
                          {product.quantity.toLocaleString()}
                        </span>
                        {product.quantity < 10 && (
                          <span className="ml-1 text-xs text-danger">⚠</span>
                        )}
                      </td>
                      <td className="text-left">${Number(product.price).toFixed(2)}</td>
                      <td className="text-left font-medium">
                        ${(Number(product.quantity) * Number(product.price)).toLocaleString()}
                      </td>
                      <td>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openStockModal(product)}
                            className="btn btn-secondary text-xs px-2 py-1"
                            title="Update Stock"
                          >
                            📦
                          </button>
                          <button
                            onClick={() => openProductModal(product)}
                            className="btn btn-secondary text-xs px-2 py-1"
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="btn btn-danger text-xs px-2 py-1"
                            title="Delete"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                {pagination.total} products
              </div>
              <div className="pagination">
                <button
                  className="page-btn"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={!pagination.hasPrev}
                >
                  ←
                </button>
                {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
                  const pageNum = i + 1;
                  return (
                    <button
                      key={pageNum}
                      className={`page-btn ${pageNum === pagination.page ? 'active' : ''}`}
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                {pagination.totalPages > 5 && (
                  <>
                    <span className="px-2 text-muted-foreground">...</span>
                    <button
                      className={`page-btn ${pagination.page === pagination.totalPages ? 'active' : ''}`}
                      onClick={() => handlePageChange(pagination.totalPages)}
                    >
                      {pagination.totalPages}
                    </button>
                  </>
                )}
                <button
                  className="page-btn"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={!pagination.hasNext}
                >
                  →
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Stock Update Modal */}
      {stockModal.product && (
        <div className="modal-overlay" onClick={closeStockModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-semibold mb-4">Update Stock</h2>
            <p className="text-muted-foreground mb-4">
              <strong>{stockModal.product.name}</strong> (SKU: {stockModal.product.sku})
            </p>

            {stockModal.error && (
              <div className="alert alert-error mb-4">{stockModal.error}</div>
            )}

            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Current Quantity</label>
              <div className="text-2xl font-bold">{stockModal.product.quantity}</div>
              <div className="text-xs text-muted-foreground">Version: {stockModal.product.version}</div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Adjustment</label>
              <div className="flex items-center gap-2">
                <button
                  className="btn btn-danger"
                  onClick={() => setStockModal((prev) => ({ ...prev, change: prev.change - 1 }))}
                >
                  -
                </button>
                <input
                  type="number"
                  className="input w-24 text-center"
                  value={stockModal.change}
                  onChange={(e) => setStockModal((prev) => ({ ...prev, change: parseInt(e.target.value, 10) || 0 }))}
                />
                <button
                  className="btn btn-success"
                  onClick={() => setStockModal((prev) => ({ ...prev, change: prev.change + 1 }))}
                >
                  +
                </button>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                New quantity: <strong>{stockModal.product.quantity + stockModal.change}</strong>
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button className="btn btn-secondary" onClick={closeStockModal}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleStockUpdate}
                disabled={stockModal.loading || stockModal.change === 0}
              >
                {stockModal.loading ? <span className="spinner" /> : 'Update Stock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Add/Edit Modal */}
      {productModal.isOpen && (
        <div className="modal-overlay" onClick={closeProductModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-semibold mb-4">
              {productModal.product ? 'Edit Product' : 'Add New Product'}
            </h2>

            {productModal.error && (
              <div className="alert alert-error mb-4">{productModal.error}</div>
            )}

            <form onSubmit={handleProductSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Name *</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">SKU *</label>
                  <input
                    type="text"
                    className="input"
                    value={formData.sku}
                    onChange={(e) => setFormData((prev) => ({ ...prev, sku: e.target.value }))}
                    required
                    disabled={!!productModal.product}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <textarea
                    className="input"
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Category *</label>
                  <select
                    className="select"
                    value={formData.category}
                    onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                    required
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Quantity</label>
                    <input
                      type="number"
                      className="input"
                      min="0"
                      value={formData.quantity}
                      onChange={(e) => setFormData((prev) => ({ ...prev, quantity: parseInt(e.target.value, 10) || 0 }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Price *</label>
                    <input
                      type="number"
                      className="input"
                      min="0"
                      step="0.01"
                      value={formData.price}
                      onChange={(e) => setFormData((prev) => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" className="btn btn-secondary" onClick={closeProductModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={productModal.loading}>
                  {productModal.loading ? <span className="spinner" /> : productModal.product ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
