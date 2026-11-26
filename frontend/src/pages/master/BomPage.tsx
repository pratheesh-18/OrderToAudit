import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Plus,
  RefreshCw,
  AlertCircle,
  History,
  Trash2,
  DollarSign,
  Package,
  Layers,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { BomService } from '../../services/bom.service';
import { ProductService } from '../../services/product.service';
import { RawMaterialService } from '../../services/rawMaterial.service';
import { Bom, Product, RawMaterial, CreateBomData } from '../../types/masterData';
import { formatCurrency } from '../../utils/formatters';

interface EditableBomRow {
  rawMaterialId: string;
  quantity: number;
  unit: string;
  isPackaging: boolean;
  scrapPercentage: number;
}

export const BomPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [productBoms, setProductBoms] = useState<Bom[]>([]);
  const [selectedBomId, setSelectedBomId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Revision Modal State
  const [showReviseModal, setShowReviseModal] = useState(false);
  const [modalBatchSize, setModalBatchSize] = useState<number>(100);
  const [modalBatchUnit, setModalBatchUnit] = useState<string>('KG');
  const [modalExpectedYield, setModalExpectedYield] = useState<number>(240);
  const [modalYieldUnit, setModalYieldUnit] = useState<string>('PACKET');
  const [modalPackagingNotes, setModalPackagingNotes] = useState<string>('');
  const [modalNotes, setModalNotes] = useState<string>('');
  const [modalItems, setModalItems] = useState<EditableBomRow[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Initial load: products and raw materials
  useEffect(() => {
    async function init() {
      try {
        const [prods, rms] = await Promise.all([
          ProductService.list(undefined, undefined, true),
          RawMaterialService.list(undefined, undefined, undefined, true),
        ]);
        setProducts(prods);
        setRawMaterials(rms);
        if (prods.length > 0) {
          setSelectedProductId(prods[0].id);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to load master references');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Load BOMs for selected product
  const loadProductBoms = useCallback(async () => {
    if (!selectedProductId) return;
    try {
      const boms = await BomService.list(selectedProductId);
      setProductBoms(boms);
      // Select active BOM first or latest version
      const active = boms.find((b) => b.isActive) || boms[0];
      if (active) {
        setSelectedBomId(active.id);
      } else {
        setSelectedBomId('');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch product BOMs');
    }
  }, [selectedProductId]);

  useEffect(() => {
    loadProductBoms();
  }, [loadProductBoms]);

  const activeBom = productBoms.find((b) => b.id === selectedBomId) || productBoms.find((b) => b.isActive);
  const selectedProduct = products.find((p) => p.id === selectedProductId);

  // Calculate Batch Cost
  const calculateBatchCost = (bom: Bom | undefined) => {
    if (!bom || !bom.items) return { totalCost: 0, costPerUnit: 0 };
    let total = 0;
    for (const item of bom.items) {
      const rate = Number(item.rawMaterial?.purchaseRate || 0);
      const qty = Number(item.quantity || 0);
      const scrap = Number(item.scrapPercentage || 0);
      const itemCost = qty * (1 + scrap / 100) * rate;
      total += itemCost;
    }
    const yieldUnits = Number(bom.expectedYield || 1);
    const unitCost = yieldUnits > 0 ? total / yieldUnits : 0;
    return { totalCost: total, costPerUnit: unitCost };
  };

  const { totalCost, costPerUnit } = calculateBatchCost(activeBom);

  // Prepare Revise Modal
  const handleOpenReviseModal = () => {
    setFormError(null);
    if (activeBom) {
      setModalBatchSize(Number(activeBom.batchSize));
      setModalBatchUnit(activeBom.batchUnit);
      setModalExpectedYield(Number(activeBom.expectedYield));
      setModalYieldUnit(activeBom.yieldUnit);
      setModalPackagingNotes(activeBom.packagingNotes || '');
      setModalNotes(activeBom.notes || '');
      setModalItems(
        activeBom.items.map((it) => ({
          rawMaterialId: it.rawMaterialId,
          quantity: Number(it.quantity),
          unit: it.unit,
          isPackaging: it.isPackaging,
          scrapPercentage: Number(it.scrapPercentage),
        }))
      );
    } else {
      setModalBatchSize(100);
      setModalBatchUnit(selectedProduct?.unit || 'KG');
      setModalExpectedYield(100);
      setModalYieldUnit(selectedProduct?.unit || 'PACKET');
      setModalPackagingNotes('');
      setModalNotes('');
      if (rawMaterials.length > 0) {
        setModalItems([
          {
            rawMaterialId: rawMaterials[0].id,
            quantity: 10,
            unit: rawMaterials[0].unit,
            isPackaging: rawMaterials[0].category === 'Packaging',
            scrapPercentage: 0,
          },
        ]);
      } else {
        setModalItems([]);
      }
    }
    setShowReviseModal(true);
  };

  const handleAddItemRow = () => {
    if (rawMaterials.length === 0) return;
    setModalItems([
      ...modalItems,
      {
        rawMaterialId: rawMaterials[0].id,
        quantity: 1,
        unit: rawMaterials[0].unit,
        isPackaging: rawMaterials[0].category === 'Packaging',
        scrapPercentage: 0,
      },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    setModalItems(modalItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof EditableBomRow, value: any) => {
    const updated = [...modalItems];
    if (field === 'rawMaterialId') {
      const rm = rawMaterials.find((r) => r.id === value);
      updated[index] = {
        ...updated[index],
        rawMaterialId: value,
        unit: rm ? rm.unit : updated[index].unit,
        isPackaging: rm ? rm.category === 'Packaging' : false,
      };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setModalItems(updated);
  };

  const handleReviseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (modalItems.length === 0) {
      setFormError('Please add at least one raw material or packaging item to the recipe.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateBomData = {
        productId: selectedProductId,
        batchSize: modalBatchSize,
        batchUnit: modalBatchUnit,
        expectedYield: modalExpectedYield,
        yieldUnit: modalYieldUnit,
        packagingNotes: modalPackagingNotes,
        notes: modalNotes,
        items: modalItems.map((it) => ({
          rawMaterialId: it.rawMaterialId,
          quantity: it.quantity,
          unit: it.unit,
          isPackaging: it.isPackaging,
          scrapPercentage: it.scrapPercentage,
        })),
      };

      const newBom = await BomService.createOrRevise(payload);
      setShowReviseModal(false);
      await loadProductBoms();
      setSelectedBomId(newBom.id);
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || 'Failed to save BOM revision');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bill of Materials (BOM) & Recipe Management"
        subtitle="Formulate standard product recipes, track ingredient quantities, packaging requirements, and manage versioned revisions."
        breadcrumbs={[{ label: 'Master Data' }, { label: 'BOM Recipes' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={loadProductBoms}
              isLoading={loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={handleOpenReviseModal}
            >
              {activeBom ? `Revise Recipe (New Version)` : `Create Standard BOM`}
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

      {/* Product Selector and Version Timeline */}
      <Card className="border-slate-200">
        <CardContent className="p-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="w-full md:max-w-md">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Select Food Product
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — {p.packSize}
                  </option>
                ))}
              </select>
            </div>

            {/* Version History Chips */}
            <div className="flex flex-col items-start md:items-end">
              <span className="text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Recipe Version History:</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {productBoms.length === 0 ? (
                  <span className="text-xs text-slate-400 italic">No recipe versions created yet</span>
                ) : (
                  productBoms.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBomId(b.id)}
                      className={`text-xs px-3 py-1 rounded-lg border font-medium transition-all ${
                        selectedBomId === b.id
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                          : b.isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      v{b.version} {b.isActive && '(Active)'}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* BOM Summary Metrics */}
      {activeBom ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card accentTop className="border-slate-200">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Standard Batch Size</span>
                  <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                    <Layers className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-extrabold text-slate-900">
                    {Number(activeBom.batchSize)} {activeBom.batchUnit}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Input material volume</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Expected Yield</span>
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                    <Package className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-extrabold text-slate-900">
                    {Number(activeBom.expectedYield)} {activeBom.yieldUnit}
                  </div>
                  <p className="text-xs text-emerald-600 mt-1 font-medium">Finished output packaging</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Estimated Batch Cost</span>
                  <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                    <DollarSign className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-extrabold text-slate-900">{formatCurrency(totalCost)}</div>
                  <p className="text-xs text-slate-500 mt-1">Total raw materials & packaging</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Cost Per Finished Unit</span>
                  <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                    <DollarSign className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-2xl font-extrabold text-purple-700">
                    {formatCurrency(costPerUnit)} / {activeBom.yieldUnit.toLowerCase()}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Selling: {formatCurrency(Number(selectedProduct?.sellingPrice || 0))}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Packaging & Processing Notes */}
          {activeBom.packagingNotes && (
            <Card className="border-slate-200 bg-amber-50/30 border-amber-200">
              <CardContent className="p-4 text-xs space-y-1">
                <p className="font-bold text-amber-900 uppercase tracking-wider">Packaging & Quality Instructions:</p>
                <p className="text-slate-700">{activeBom.packagingNotes}</p>
              </CardContent>
            </Card>
          )}

          {/* Recipe Items Table */}
          <Card className="border-slate-200">
            <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <CardTitle className="text-base font-bold text-slate-900">
                  Recipe Ingredients & Packaging Materials (Version {activeBom.version})
                </CardTitle>
                <CardDescription className="text-xs">
                  Required bill of materials per {Number(activeBom.batchSize)} {activeBom.batchUnit} production run
                </CardDescription>
              </div>
              <Badge variant={activeBom.isActive ? 'success' : 'neutral'} dot size="sm">
                {activeBom.isActive ? 'Active Standard Version' : 'Historical Revision'}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Material Code</TableHead>
                    <TableHead>Material Name</TableHead>
                    <TableHead>Required Qty</TableHead>
                    <TableHead>Scrap Allowance</TableHead>
                    <TableHead>Standard Rate</TableHead>
                    <TableHead className="text-right">Extended Material Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeBom.items.map((item, idx) => {
                    const rate = Number(item.rawMaterial?.purchaseRate || 0);
                    const qty = Number(item.quantity || 0);
                    const scrap = Number(item.scrapPercentage || 0);
                    const lineCost = qty * (1 + scrap / 100) * rate;

                    return (
                      <TableRow key={idx}>
                        <TableCell>
                          <Badge variant={item.isPackaging ? 'info' : 'neutral'} size="sm">
                            {item.isPackaging ? 'Packaging' : 'Ingredient'}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-slate-800">
                          {item.rawMaterial?.code}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-slate-800">
                          {item.rawMaterial?.name}
                        </TableCell>
                        <TableCell className="text-xs font-mono font-bold text-slate-900">
                          {qty} {item.unit}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 font-mono">
                          {scrap > 0 ? `${scrap}%` : '0%'}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 font-mono">
                          {formatCurrency(rate)} / {item.unit}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold font-mono text-slate-900">
                          {formatCurrency(lineCost)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="border-slate-200">
          <CardContent className="py-12 text-center space-y-3">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">No BOM Recipe Configured</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              This product does not have a Bill of Materials recipe yet. Configure one to enable material issue and production runs.
            </p>
            <Button variant="primary" size="sm" onClick={handleOpenReviseModal} leftIcon={<Plus className="w-4 h-4" />}>
              Formulate Initial BOM
            </Button>
          </CardContent>
        </Card>
      )}

      {/* CREATE / REVISE BOM MODAL */}
      {showReviseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeBom ? `Revise Recipe Formulation (v${(activeBom.version || 1) + 1})` : 'Create Standard BOM'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Product: <strong className="text-slate-800">{selectedProduct?.name} ({selectedProduct?.sku})</strong>
                </p>
              </div>
              <button
                onClick={() => setShowReviseModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReviseSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Batch parameters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <Input
                  label="Batch Size"
                  type="number"
                  step="0.01"
                  required
                  value={modalBatchSize}
                  onChange={(e) => setModalBatchSize(parseFloat(e.target.value) || 0)}
                />
                <Input
                  label="Batch Unit"
                  required
                  value={modalBatchUnit}
                  onChange={(e) => setModalBatchUnit(e.target.value)}
                />
                <Input
                  label="Expected Yield"
                  type="number"
                  step="0.01"
                  required
                  value={modalExpectedYield}
                  onChange={(e) => setModalExpectedYield(parseFloat(e.target.value) || 0)}
                />
                <Input
                  label="Yield Unit"
                  required
                  value={modalYieldUnit}
                  onChange={(e) => setModalYieldUnit(e.target.value)}
                />
              </div>

              {/* Recipe Items Rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Required Raw Materials & Packaging Items
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddItemRow}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add Ingredient / Material
                  </Button>
                </div>

                <div className="space-y-2">
                  {modalItems.map((item, index) => (
                    <div
                      key={index}
                      className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg border border-slate-200 bg-white shadow-xs"
                    >
                      <div className="col-span-12 sm:col-span-5">
                        <select
                          value={item.rawMaterialId}
                          onChange={(e) => handleItemChange(index, 'rawMaterialId', e.target.value)}
                          className="w-full text-xs rounded border border-slate-300 p-1.5 focus:ring-1 focus:ring-brand-500"
                        >
                          {rawMaterials.map((rm) => (
                            <option key={rm.id} value={rm.id}>
                              [{rm.category}] {rm.name} ({rm.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          step="0.001"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                          className="w-full text-xs rounded border border-slate-300 p-1.5 focus:ring-1 focus:ring-brand-500"
                        />
                      </div>

                      <div className="col-span-3 sm:col-span-2">
                        <input
                          type="text"
                          placeholder="Unit"
                          value={item.unit}
                          onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                          className="w-full text-xs rounded border border-slate-300 p-1.5 focus:ring-1 focus:ring-brand-500"
                        />
                      </div>

                      <div className="col-span-3 sm:col-span-2">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="Scrap %"
                          title="Scrap %"
                          value={item.scrapPercentage}
                          onChange={(e) => handleItemChange(index, 'scrapPercentage', parseFloat(e.target.value) || 0)}
                          className="w-full text-xs rounded border border-slate-300 p-1.5 focus:ring-1 focus:ring-brand-500"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(index)}
                          className="text-slate-400 hover:text-red-600 p-1 rounded"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Packaging instructions */}
              <Input
                label="Packaging Requirements & Specifications"
                placeholder="Pouch specifications, tare weights, shipper cartons, tamper seals..."
                value={modalPackagingNotes}
                onChange={(e) => setModalPackagingNotes(e.target.value)}
              />

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setShowReviseModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={submitting}
                >
                  {activeBom ? `Publish Revision (v${(activeBom.version || 1) + 1})` : 'Save Recipe'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
