import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  Layers,
  RefreshCw,
  X,
  History,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ProductService } from '../../services/product.service';
import { BomService } from '../../services/bom.service';
import { productionService } from '../../services/production.service';
import { Product, Bom } from '../../types/masterData';
import { BomRequirementsResponse } from '../../types/production';

interface MaterialRowState {
  rawMaterialId: string;
  name: string;
  code: string;
  category: string;
  isPackaging: boolean;
  unit: string;
  plannedQuantity: number;
  actualQuantity: number | string;
  damagedQuantity: number | string;
  scrapQuantity: number | string;
  currentStock: number;
  notes: string;
}

export const ProductionRunPage: React.FC = () => {
  const navigate = useNavigate();

  // Master lookups
  const [products, setProducts] = useState<Product[]>([]);
  const [boms, setBoms] = useState<Bom[]>([]);

  // Form selection states
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedBomId, setSelectedBomId] = useState<string>('');
  const [batchMultiplier, setBatchMultiplier] = useState<number>(1);
  const [productionDate, setProductionDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState<string>('');

  // Live BOM calculation state
  const [bomData, setBomData] = useState<BomRequirementsResponse | null>(null);
  const [bomLoading, setBomLoading] = useState<boolean>(false);

  // Supervisor entry state
  const [actualGoodOutput, setActualGoodOutput] = useState<number | string>('');
  const [materialRows, setMaterialRows] = useState<MaterialRowState[]>([]);

  // Tolerance config
  const tolerance = 3.0; // 3% standard benchmark tolerance

  // Feedback states
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successRun, setSuccessRun] = useState<any | null>(null);

  // 1. Load active products
  useEffect(() => {
    const loadProducts = async () => {
      try {
        const data = await ProductService.list(undefined, undefined, true);
        setProducts(data);
        if (data.length > 0) {
          // Select Murukku if available (for benchmark), else first product
          const murukku = data.find((p) => p.name.toLowerCase().includes('murukku'));
          setSelectedProductId(murukku ? murukku.id : data[0].id);
        }
      } catch (err: any) {
        console.error('Failed to load products:', err);
      }
    };
    loadProducts();
  }, []);

  // 2. Load BOMs when product changes
  useEffect(() => {
    if (!selectedProductId) return;
    const loadProductBoms = async () => {
      try {
        const productBoms = await BomService.list(selectedProductId);
        setBoms(productBoms);
        const active = productBoms.find((b: Bom) => b.isActive);
        setSelectedBomId(active ? active.id : productBoms[0]?.id || '');
      } catch (err: any) {
        console.error('Failed to load BOMs:', err);
      }
    };
    loadProductBoms();
  }, [selectedProductId]);

  // 3. Fetch BOM Requirements and populate table rows
  const fetchRequirements = useCallback(async () => {
    if (!selectedProductId || !selectedBomId) return;
    try {
      setBomLoading(true);
      const req = await productionService.getBomRequirements(
        selectedProductId,
        selectedBomId,
        batchMultiplier
      );
      setBomData(req);

      // Initialize actual inputs with planned defaults
      setActualGoodOutput(req.expectedOutput);

      const rows: MaterialRowState[] = req.materials.map((m) => ({
        rawMaterialId: m.rawMaterialId,
        name: m.rawMaterial.name,
        code: m.rawMaterial.code,
        category: m.rawMaterial.category,
        isPackaging: m.isPackaging,
        unit: m.unit,
        plannedQuantity: m.plannedQuantity,
        actualQuantity: m.plannedQuantity, // default to planned
        damagedQuantity: 0,
        scrapQuantity: 0,
        currentStock: m.currentStock,
        notes: '',
      }));
      setMaterialRows(rows);
    } catch (err: any) {
      console.error('Failed to load BOM requirements:', err);
    } finally {
      setBomLoading(false);
    }
  }, [selectedProductId, selectedBomId, batchMultiplier]);

  useEffect(() => {
    fetchRequirements();
  }, [fetchRequirements]);

  // Handle material row change
  const handleMaterialChange = (
    index: number,
    field: 'actualQuantity' | 'damagedQuantity' | 'scrapQuantity' | 'notes',
    val: any
  ) => {
    setMaterialRows((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  // Yield Variance calculation
  const yieldVariance = useMemo(() => {
    const planned = bomData ? Number(bomData.expectedOutput) : 0;
    const actual = Number(actualGoodOutput) || 0;
    if (planned <= 0) return { varianceQty: 0, variancePercent: 0, isWarning: false };

    const diff = actual - planned;
    const pct = ((actual - planned) / planned) * 100;
    const isWarning = Math.abs(pct) > tolerance;

    return {
      planned,
      actual,
      varianceQty: parseFloat(diff.toFixed(2)),
      variancePercent: parseFloat(pct.toFixed(2)),
      isWarning,
    };
  }, [bomData, actualGoodOutput, tolerance]);

  // Handle Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessRun(null);
    setSubmitting(true);

    try {
      if (!selectedProductId || !selectedBomId) {
        throw new Error('Please select product and BOM recipe formulation.');
      }

      if (Number(actualGoodOutput) < 0) {
        throw new Error('Actual good output cannot be negative.');
      }

      const payload = {
        productId: selectedProductId,
        bomId: selectedBomId,
        batchMultiplier,
        batchQuantity: batchMultiplier,
        batchUnit: bomData?.batchUnit || 'BATCH',
        actualGoodOutput: parseFloat(actualGoodOutput.toString()),
        outputUnit: bomData?.outputUnit || 'PACKET',
        tolerancePercentage: tolerance,
        productionDate,
        notes,
        materials: materialRows.map((r) => ({
          rawMaterialId: r.rawMaterialId,
          actualQuantity: parseFloat((Number(r.actualQuantity) || 0).toString()),
          damagedQuantity: parseFloat((Number(r.damagedQuantity) || 0).toString()),
          scrapQuantity: parseFloat((Number(r.scrapQuantity) || 0).toString()),
          unit: r.unit,
          notes: r.notes || undefined,
        })),
      };

      const result = await productionService.createRun(payload);
      setSuccessRun(result);
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || err.message || 'Failed to submit production run.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Production Execution & BOM Engine"
        subtitle="Scale recipe formulations, record actual material consumption, monitor automated variance alerts, and update inventory."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/production/runs')}
              className="border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <History className="w-4 h-4 mr-1.5 text-slate-500" />
              Production History
            </Button>
          </div>
        }
      />

      {/* Success Banner */}
      {successRun && (
        <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-emerald-900">
                  Production Run {successRun.runNumber} Completed & Posted!
                </h4>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Stock balances updated: {successRun.actualGoodOutput} {successRun.outputUnit} added to Finished Goods, raw materials & packaging deducted from inventory.
                </p>
              </div>
            </div>
            <button onClick={() => setSuccessRun(null)} className="text-emerald-600 hover:text-emerald-800">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-emerald-200/60">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/production/runs')}
              className="text-xs bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100"
            >
              View in Production History
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/inventory/summary')}
              className="text-xs bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            >
              Check Stock Balances
            </Button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage('')} className="text-red-600 hover:text-red-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Execution Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1 & 2: Product & BOM Selection Configuration */}
        <Card className="p-5 border border-slate-200">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Factory className="w-4 h-4 text-red-700" />
            Step 1: Select Product & Recipe Parameters
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Product Dropdown */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Finished Good Product *
              </label>
              <select
                required
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none bg-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>

            {/* BOM Version */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                BOM Recipe Version *
              </label>
              <select
                required
                value={selectedBomId}
                onChange={(e) => setSelectedBomId(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none bg-white"
              >
                {boms.map((b) => (
                  <option key={b.id} value={b.id}>
                    Version {b.version} {b.isActive ? '(Active)' : ''} - Yield: {b.expectedYield} {b.yieldUnit}
                  </option>
                ))}
              </select>
            </div>

            {/* Batch Multiplier */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Batch Run Multiplier *
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="100"
                  required
                  value={batchMultiplier}
                  onChange={(e) => setBatchMultiplier(parseFloat(e.target.value) || 1)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none font-mono font-bold text-slate-800"
                />
                <span className="text-xs text-slate-500 whitespace-nowrap">x Batch</span>
              </div>
            </div>

            {/* Production Date */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Production Run Date
              </label>
              <input
                type="date"
                required
                value={productionDate}
                onChange={(e) => setProductionDate(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Benchmark info banner */}
          {selectedProductId && products.find((p) => p.id === selectedProductId)?.name.includes('Murukku') && (
            <div className="mt-4 p-3 bg-red-50/70 border border-red-200 rounded-lg flex items-center justify-between text-xs text-red-900">
              <div className="flex items-center gap-2">
                <Badge variant="red">Benchmark Recipe</Badge>
                <span>Murukku 200g: 1 Batch = 200 pkts yield | Flour 40kg, Oil 10L, Spices 1.2kg, Pouches 200, Cartons 10.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActualGoodOutput(188);
                  setMaterialRows((prev) =>
                    prev.map((r) => {
                      if (r.name.toLowerCase().includes('oil')) return { ...r, actualQuantity: 10.5 };
                      if (r.name.toLowerCase().includes('pouch')) return { ...r, actualQuantity: 188, damagedQuantity: 6 };
                      if (r.name.toLowerCase().includes('carton')) return { ...r, actualQuantity: 9 };
                      return r;
                    })
                  );
                }}
                className="text-xs font-bold underline text-red-700 hover:text-red-900"
              >
                Fill Benchmark Actuals (Oil 10.5L, Output 188, Damaged 6)
              </button>
            </div>
          )}
        </Card>

        {/* Step 2: Planned vs Actual Output & Yield Variance */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4 border border-slate-200 bg-slate-50">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Planned Expected Output
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-slate-900 font-mono">
                {bomData?.expectedOutput || 0}
              </span>
              <span className="text-xs font-semibold text-slate-600">{bomData?.outputUnit || 'PACKET'}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">BOM Standard yield × {batchMultiplier} batch</p>
          </Card>

          <Card className="p-4 border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider block">
              Actual Good Output *
            </span>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="number"
                step="1"
                min="0"
                required
                value={actualGoodOutput}
                onChange={(e) => setActualGoodOutput(e.target.value)}
                className="w-full text-xl font-bold px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none font-mono text-slate-900"
              />
              <span className="text-xs font-semibold text-slate-600">{bomData?.outputUnit || 'PACKET'}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Inspected saleable finished goods</p>
          </Card>

          <Card
            className={`p-4 border ${
              yieldVariance.isWarning
                ? 'bg-red-50 border-red-300'
                : 'bg-emerald-50 border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                Yield Variance
              </span>
              {yieldVariance.isWarning ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Warning (&gt;3%)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Within Tolerance
                </span>
              )}
            </div>

            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={`text-2xl font-extrabold font-mono ${
                  yieldVariance.isWarning ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {yieldVariance.variancePercent > 0 ? `+${yieldVariance.variancePercent}%` : `${yieldVariance.variancePercent}%`}
              </span>
              <span className="text-xs font-mono font-medium text-slate-600">
                ({yieldVariance.varianceQty > 0 ? `+${yieldVariance.varianceQty}` : yieldVariance.varianceQty} {bomData?.outputUnit})
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              {yieldVariance.isWarning
                ? 'Abnormal production yield shortfall exceeds 3% benchmark tolerance.'
                : 'Yield output matches recipe expectations.'}
            </p>
          </Card>
        </div>

        {/* Step 3: Material Consumption Details Table */}
        <Card className="overflow-hidden border border-slate-200 shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-red-700" />
                Step 3: Actual Material & Packaging Consumption
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Enter actual floor consumption. Discrepancies exceeding ±3% trigger automated variance warnings.
              </p>
            </div>
            <div className="text-xs text-slate-500 font-mono">
              Tolerance: <span className="font-bold text-slate-800">±{tolerance}%</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">Raw Material / Packaging</th>
                  <th className="py-2.5 px-3 text-right">Planned Qty</th>
                  <th className="py-2.5 px-3 text-right">Actual Consumed *</th>
                  <th className="py-2.5 px-3 text-right">Damaged Qty</th>
                  <th className="py-2.5 px-3 text-right">Total Deducted</th>
                  <th className="py-2.5 px-3 text-right">Current Stock</th>
                  <th className="py-2.5 px-3 text-right">Variance %</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bomLoading ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-1 text-red-600" />
                      Loading recipe material scaling...
                    </td>
                  </tr>
                ) : materialRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No materials required for this recipe.
                    </td>
                  </tr>
                ) : (
                  materialRows.map((row, idx) => {
                    const actualNum = Number(row.actualQuantity) || 0;
                    const damagedNum = Number(row.damagedQuantity) || 0;
                    const scrapNum = Number(row.scrapQuantity) || 0;
                    const totalConsumed = actualNum + damagedNum + scrapNum;

                    // Variance % = ((actualQuantity - plannedQuantity) / plannedQuantity) * 100
                    let varPct = 0;
                    if (row.plannedQuantity > 0) {
                      varPct = ((actualNum - row.plannedQuantity) / row.plannedQuantity) * 100;
                    }
                    varPct = parseFloat(varPct.toFixed(2));
                    const isWarn = Math.abs(varPct) > tolerance;
                    const isInsufficient = row.currentStock < totalConsumed;

                    return (
                      <tr
                        key={row.rawMaterialId}
                        className={`hover:bg-slate-50/70 transition-colors ${
                          isWarn ? 'bg-amber-50/30' : ''
                        }`}
                      >
                        {/* Material Name & Category */}
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">{row.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {row.code} • {row.isPackaging ? 'Packaging' : row.category}
                          </div>
                        </td>

                        {/* Planned Qty */}
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                          {row.plannedQuantity} <span className="text-[10px] text-slate-400">{row.unit}</span>
                        </td>

                        {/* Actual Consumed Input */}
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={row.actualQuantity}
                            onChange={(e) => handleMaterialChange(idx, 'actualQuantity', e.target.value)}
                            className="w-24 text-right px-2 py-1 border border-slate-300 rounded text-xs font-mono font-bold focus:ring-1 focus:ring-red-600 focus:outline-none"
                          />
                        </td>

                        {/* Damaged Qty Input */}
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0"
                            value={row.damagedQuantity}
                            onChange={(e) => handleMaterialChange(idx, 'damagedQuantity', e.target.value)}
                            className="w-20 text-right px-2 py-1 border border-slate-200 rounded text-xs font-mono text-slate-600 focus:ring-1 focus:ring-red-600 focus:outline-none"
                          />
                        </td>

                        {/* Total Deducted */}
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                          {totalConsumed.toFixed(2)} {row.unit}
                        </td>

                        {/* Current Stock */}
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span
                            className={
                              isInsufficient ? 'text-red-600 font-bold' : 'text-slate-600'
                            }
                          >
                            {row.currentStock} {row.unit}
                          </span>
                        </td>

                        {/* Variance % */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          <span
                            className={
                              isWarn
                                ? varPct > 0
                                  ? 'text-amber-700 font-bold'
                                  : 'text-red-700 font-bold'
                                : 'text-slate-600'
                            }
                          >
                            {varPct > 0 ? `+${varPct}%` : `${varPct}%`}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="py-2.5 px-3 text-center">
                          {isWarn ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              {varPct > 0 ? '+Var Alert' : '-Var Alert'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Normal
                            </span>
                          )}
                        </td>

                        {/* Notes */}
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            placeholder="Reason / notes..."
                            value={row.notes}
                            onChange={(e) => handleMaterialChange(idx, 'notes', e.target.value)}
                            className="w-32 px-2 py-0.5 text-[11px] border border-slate-200 rounded focus:outline-none focus:border-red-600"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Step 4: Submission & Execution Action */}
        <Card className="p-4 bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-1/2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Production Run Supervisor Remarks / Log:
            </label>
            <input
              type="text"
              placeholder="e.g. Standard morning shift run. Frying temperature 180C."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none bg-white"
            />
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchRequirements}
              className="border-slate-300 text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="w-4 h-4 mr-1.5" />
              Reset Inputs
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting || bomLoading}
              className="bg-red-700 hover:bg-red-800 text-white font-semibold px-5"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
                  Processing Run & Updating Stock...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-1.5 fill-white" />
                  Post Production Run to Inventory
                </>
              )}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
};
