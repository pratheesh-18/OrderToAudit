import React, { useState, useEffect, useCallback } from 'react';
import {
  Layers,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Edit2,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { RawMaterialService } from '../../services/rawMaterial.service';
import { RawMaterial, CreateRawMaterialData } from '../../types/masterData';
import { formatCurrency } from '../../utils/formatters';

const materialCategories = ['Ingredients', 'Packaging', 'Spices & Additives', 'Consumables', 'Dairy & Fats'];
const unitOptions = ['KG', 'LITER', 'GRAM', 'PIECE', 'BOX', 'ROLL', 'TON'];

export const RawMaterialsPage: React.FC = () => {
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState<CreateRawMaterialData>({
    name: '',
    code: '',
    category: 'Ingredients',
    unit: 'KG',
    purchaseRate: 0,
    reorderLevel: 100,
    currentStock: 0,
    isActive: true,
  });

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const data = await RawMaterialService.list(categoryFilter, lowStockOnly, search);
      setMaterials(data);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to fetch raw materials');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, lowStockOnly, search]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedId(null);
    setFormError(null);
    setFormData({
      name: '',
      code: '',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 0,
      reorderLevel: 100,
      currentStock: 0,
      isActive: true,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (m: RawMaterial) => {
    setIsEditing(true);
    setSelectedId(m.id);
    setFormError(null);
    setFormData({
      name: m.name,
      code: m.code,
      category: m.category,
      unit: m.unit,
      purchaseRate: Number(m.purchaseRate),
      reorderLevel: Number(m.reorderLevel),
      currentStock: Number(m.currentStock),
      isActive: m.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (isEditing && selectedId) {
        await RawMaterialService.update(selectedId, formData);
      } else {
        await RawMaterialService.create(formData);
      }
      setShowModal(false);
      await fetchMaterials();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (m: RawMaterial) => {
    const action = m.isActive ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} material ${m.name} (${m.code})?`)) return;

    try {
      await RawMaterialService.toggleStatus(m.id, !m.isActive);
      await fetchMaterials();
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Failed to toggle status');
    }
  };

  const lowStockCount = materials.filter(m => Number(m.currentStock) <= Number(m.reorderLevel)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Raw Material & Packaging Inventory Master"
        subtitle="Configure ingredient specifications, packaging consumables, procurement standard costs, and safety reorder thresholds."
        breadcrumbs={[{ label: 'Master Data' }, { label: 'Raw Materials' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={fetchMaterials}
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
              Add Raw Material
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
                placeholder="Search by material name, code, category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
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
                {materialCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              {/* Low Stock Warning Filter */}
              <button
                type="button"
                onClick={() => setLowStockOnly(!lowStockOnly)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                  lowStockOnly
                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Low Stock Alert ({lowStockCount})</span>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Raw Materials Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material Code</TableHead>
                <TableHead>Material Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Purchase Rate</TableHead>
                <TableHead>Reorder Threshold</TableHead>
                <TableHead>Current Warehouse Stock</TableHead>
                <TableHead>Stock Level</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {materials.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-8 text-slate-400">
                    {loading ? 'Loading raw materials from PostgreSQL...' : 'No raw materials found.'}
                  </TableCell>
                </TableRow>
              ) : (
                materials.map((m) => {
                  const stockNum = Number(m.currentStock);
                  const reorderNum = Number(m.reorderLevel);
                  const isLow = stockNum <= reorderNum;

                  return (
                    <TableRow key={m.id}>
                      <TableCell className="font-mono text-xs font-bold text-slate-900">
                        {m.code}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-800 text-xs">{m.name}</TableCell>
                      <TableCell>
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          {m.category}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs font-mono font-medium text-slate-600">{m.unit}</TableCell>
                      <TableCell className="text-xs font-bold text-slate-900">
                        {formatCurrency(Number(m.purchaseRate))} / {m.unit}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 font-mono">
                        {reorderNum} {m.unit}
                      </TableCell>
                      <TableCell className="text-xs font-mono font-bold text-slate-900">
                        {stockNum} {m.unit}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isLow ? 'warning' : 'success'} dot size="sm">
                          {isLow ? 'Below Reorder' : 'Sufficient'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                            m.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {m.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          <span>{m.isActive ? 'Active' : 'Disabled'}</span>
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(m)}
                            title="Edit Material"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant={m.isActive ? 'ghost' : 'outline'}
                            size="sm"
                            className={m.isActive ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700'}
                            onClick={() => handleToggleStatus(m)}
                            title={m.isActive ? 'Deactivate Material' : 'Activate Material'}
                          >
                            {m.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* CREATE / EDIT RAW MATERIAL MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <Layers className="w-5 h-5 text-brand-600" />
                <span>{isEditing ? 'Edit Raw Material' : 'Register New Raw Material'}</span>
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
                  label="Material Name"
                  required
                  placeholder="e.g. Wheat Flour Grade A"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                <Input
                  label="Material Code"
                  required
                  placeholder="e.g. RM-WHT-FLR"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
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
                    {materialCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Unit of Measurement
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Purchase Rate ($)"
                  type="number"
                  step="0.01"
                  required
                  value={formData.purchaseRate}
                  onChange={(e) => setFormData({ ...formData, purchaseRate: parseFloat(e.target.value) || 0 })}
                />
                <Input
                  label="Reorder Safety Level"
                  type="number"
                  step="1"
                  required
                  value={formData.reorderLevel}
                  onChange={(e) => setFormData({ ...formData, reorderLevel: parseFloat(e.target.value) || 0 })}
                />
                <Input
                  label="Initial Warehouse Stock"
                  type="number"
                  step="1"
                  value={formData.currentStock}
                  onChange={(e) => setFormData({ ...formData, currentStock: parseFloat(e.target.value) || 0 })}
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
                  {isEditing ? 'Save Material' : 'Register Material'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
