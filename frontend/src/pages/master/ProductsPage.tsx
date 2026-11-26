import React, { useState, useEffect, useCallback } from 'react';
import {
  Package,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Edit2,
  RefreshCw,
  AlertCircle,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { ProductService } from '../../services/product.service';
import { Product, CreateProductData } from '../../types/masterData';
import { formatCurrency } from '../../utils/formatters';

const productCategories = ['Bakery', 'Flours & Grains', 'Bakery & Confectionery', 'Snacks', 'Beverages', 'Spices & Seasonings'];
const unitOptions = ['PACKET', 'BOX', 'PIECE', 'KG', 'GRAM', 'TIN', 'JAR'];

export const ProductsPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState<CreateProductData>({
    name: '',
    sku: '',
    category: 'Bakery',
    description: '',
    packSize: '',
    sellingPrice: 0,
    gstRate: 5.0,
    hsnCode: '1905',
    unit: 'PACKET',
    isActive: true,
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const activeParam = statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE';
      const data = await ProductService.list(categoryFilter, search, activeParam);
      setProducts(data);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search, statusFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedId(null);
    setFormError(null);
    setFormData({
      name: '',
      sku: '',
      category: 'Bakery',
      description: '',
      packSize: '',
      sellingPrice: 0,
      gstRate: 5.0,
      hsnCode: '1905',
      unit: 'PACKET',
      isActive: true,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (prod: Product) => {
    setIsEditing(true);
    setSelectedId(prod.id);
    setFormError(null);
    setFormData({
      name: prod.name,
      sku: prod.sku,
      category: prod.category,
      description: prod.description || '',
      packSize: prod.packSize,
      sellingPrice: Number(prod.sellingPrice),
      gstRate: Number(prod.gstRate),
      hsnCode: prod.hsnCode,
      unit: prod.unit,
      isActive: prod.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (isEditing && selectedId) {
        await ProductService.update(selectedId, formData);
      } else {
        await ProductService.create(formData);
      }
      setShowModal(false);
      await fetchProducts();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (prod: Product) => {
    const action = prod.isActive ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} product ${prod.name} (${prod.sku})?`)) return;

    try {
      await ProductService.toggleStatus(prod.id, !prod.isActive);
      await fetchProducts();
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Failed to toggle status');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Master Management"
        subtitle="Configure finished food goods, SKUs, pack sizes, selling rates, and GST/HSN tax classifications."
        breadcrumbs={[{ label: 'Master Data' }, { label: 'Products' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={fetchProducts}
              isLoading={loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={handleOpenCreate}
            >
              Add New Product
            </Button>
          </>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Filter and Search Bar */}
      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:max-w-md">
              <Input
                placeholder="Search by product name, SKU code, HSN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Filter className="w-3.5 h-3.5" />
                <span>Category:</span>
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ALL">All Categories</option>
                {productCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Deactivated</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product SKU</TableHead>
                <TableHead>Product Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Pack Size</TableHead>
                <TableHead>Selling Price</TableHead>
                <TableHead>GST %</TableHead>
                <TableHead>HSN Code</TableHead>
                <TableHead>Active Recipe</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-8 text-slate-400">
                    {loading ? 'Loading products from PostgreSQL...' : 'No products found.'}
                  </TableCell>
                </TableRow>
              ) : (
                products.map((prod) => (
                  <TableRow key={prod.id}>
                    <TableCell className="font-mono text-xs font-bold text-slate-900">
                      {prod.sku}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{prod.name}</p>
                        {prod.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-1">{prod.description}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {prod.category}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700 font-medium">{prod.packSize}</TableCell>
                    <TableCell className="text-xs font-bold text-slate-900">
                      {formatCurrency(Number(prod.sellingPrice))}
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-emerald-700 font-mono">
                      {Number(prod.gstRate)}%
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 font-mono">{prod.hsnCode}</TableCell>
                    <TableCell>
                      {prod.boms && prod.boms.length > 0 ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                          v{prod.boms[0].version} ({prod.boms[0].batchSize} {prod.boms[0].batchUnit})
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No BOM</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          prod.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {prod.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        <span>{prod.isActive ? 'Active' : 'Disabled'}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(prod)}
                          title="Edit Product"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant={prod.isActive ? 'ghost' : 'outline'}
                          size="sm"
                          className={prod.isActive ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700'}
                          onClick={() => handleToggleStatus(prod)}
                          title={prod.isActive ? 'Deactivate Product' : 'Activate Product'}
                        >
                          {prod.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* CREATE / EDIT PRODUCT MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <Package className="w-5 h-5 text-brand-600" />
                <span>{isEditing ? 'Edit Product Specification' : 'Add New Commercial Product'}</span>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Product Name"
                  required
                  placeholder="e.g. Whole Wheat Loaf 400g"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                <Input
                  label="Product Code / SKU"
                  required
                  placeholder="e.g. PROD-BRD-400"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {productCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Pack Size / Specification"
                  required
                  placeholder="e.g. 400g Loaf, 5kg Bag"
                  value={formData.packSize}
                  onChange={(e) => setFormData({ ...formData, packSize: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Selling Price ($)"
                  type="number"
                  step="0.01"
                  required
                  value={formData.sellingPrice}
                  onChange={(e) => setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) || 0 })}
                />
                <Input
                  label="GST Rate (%)"
                  type="number"
                  step="0.01"
                  required
                  value={formData.gstRate}
                  onChange={(e) => setFormData({ ...formData, gstRate: parseFloat(e.target.value) || 0 })}
                />
                <Input
                  label="HSN Code"
                  required
                  placeholder="1905"
                  value={formData.hsnCode}
                  onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                  Primary Unit of Measure
                </label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {unitOptions.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                  Product Description
                </label>
                <textarea
                  rows={2}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Ingredients overview, shelf life, packaging details..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={submitting}
                >
                  {isEditing ? 'Save Product' : 'Create Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
