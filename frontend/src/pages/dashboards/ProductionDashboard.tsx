import React from 'react';
import { Factory, Layers, AlertCircle, PackageCheck, PlayCircle } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';

const activeBatches = [
  { batchId: 'BATCH-2026-901', product: 'Artisan Sourdough Mix', stage: 'BOM Material Issue', targetUnits: 800, actualUnits: 792, wastage: '1.0%', status: 'In Progress' },
  { batchId: 'BATCH-2026-902', product: 'Gluten-Free Oat Flour (25kg)', stage: 'Mixing & Milling', targetUnits: 1200, actualUnits: 1185, wastage: '1.25%', status: 'In Progress' },
  { batchId: 'BATCH-2026-903', product: 'Organic Rye Grain Flakes', stage: 'Packaging & QC Inspection', targetUnits: 500, actualUnits: 498, wastage: '0.4%', status: 'Quality Hold' },
  { batchId: 'BATCH-2026-904', product: 'Multigrain Premix Flour', stage: 'Finished Goods Stocking', targetUnits: 1500, actualUnits: 1488, wastage: '0.8%', status: 'Completed' },
];

export const ProductionDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Supervisor Floor"
        subtitle="Manage BOM recipes, raw material consumption, batch runs, and wastage costing analysis."
        breadcrumbs={[{ label: 'Production Dashboard' }]}
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<PlayCircle className="w-4 h-4" />}
            onClick={() => alert('Start Production Run modal (Milestone 04 module)')}
          >
            Initiate Batch Run
          </Button>
        }
      />

      {/* Production KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card accentTop className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Batches</span>
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                <Factory className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">4 Runs</div>
              <p className="text-xs text-slate-500 mt-1">2 in mixing, 1 in packaging</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Raw Material Level</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <Layers className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">94.8%</div>
              <p className="text-xs text-emerald-600 mt-1 font-medium">BOM materials sufficient</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Wastage Rate</span>
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                <AlertCircle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">1.1%</div>
              <p className="text-xs text-slate-500 mt-1">Allowance limit: 2.0%</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Output Today</span>
              <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                <PackageCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">3,963 Units</div>
              <p className="text-xs text-slate-500 mt-1">Finished goods to warehouse</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Batches Table */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Live Production Batches</CardTitle>
            <CardDescription className="text-xs">Real-time monitoring of raw material issue to finished goods stock</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch Lot #</TableHead>
                <TableHead>Food Product Description</TableHead>
                <TableHead>Manufacturing Stage</TableHead>
                <TableHead>Target Output</TableHead>
                <TableHead>Yield Units</TableHead>
                <TableHead>Wastage %</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeBatches.map((b) => (
                <TableRow key={b.batchId}>
                  <TableCell className="font-semibold text-slate-900 font-mono text-xs">{b.batchId}</TableCell>
                  <TableCell className="font-medium text-slate-800 text-xs">{b.product}</TableCell>
                  <TableCell className="text-xs text-slate-600">{b.stage}</TableCell>
                  <TableCell className="text-xs font-mono">{b.targetUnits} units</TableCell>
                  <TableCell className="text-xs font-bold text-slate-900 font-mono">{b.actualUnits} units</TableCell>
                  <TableCell className="text-xs font-semibold text-emerald-700">{b.wastage}</TableCell>
                  <TableCell>
                    <Badge variant={b.status === 'Completed' ? 'success' : b.status === 'Quality Hold' ? 'warning' : 'info'} dot size="sm">
                      {b.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
