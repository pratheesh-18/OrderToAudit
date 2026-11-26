import React from 'react';
import { FileCheck2, Scale, AlertTriangle, FileSpreadsheet, Download } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';

const auditLedger = [
  { auditId: 'AUD-991', orderRef: 'ORD-10491', entity: 'Pacific Provisions', gstReconciled: true, discrepancy: 'None', score: 99, status: 'Passed' },
  { auditId: 'AUD-992', orderRef: 'ORD-10492', entity: 'Midwest Dairy Co', gstReconciled: false, discrepancy: 'Tax rate mismatch 5% vs 12%', score: 82, status: 'Flagged' },
  { auditId: 'AUD-993', orderRef: 'ORD-10493', entity: 'St. Claire Mills', gstReconciled: true, discrepancy: 'Tare weight delta 0.4%', score: 94, status: 'Passed' },
  { auditId: 'AUD-994', orderRef: 'ORD-10494', entity: 'Alpine Cold Storage', gstReconciled: true, discrepancy: 'None', score: 100, status: 'Passed' },
];

export const AuditorDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit & Compliance Hub"
        subtitle="GST tax invoice reconciliation, dispatch verification, and monthly statutory audit reporting."
        breadcrumbs={[{ label: 'Auditor Dashboard' }]}
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={() => alert('Monthly Statutory Audit Report generated (PDF)')}
          >
            Export Audit Package
          </Button>
        }
      />

      {/* Auditor KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card accentTop className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Audit Compliance</span>
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                <FileCheck2 className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">99.1%</div>
              <p className="text-xs text-emerald-600 mt-1 font-medium">1,248 inspections signed</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">GST Invoices Reconciled</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <Scale className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">98.4%</div>
              <p className="text-xs text-slate-500 mt-1">Intra/Interstate matched</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Open Discrepancies</span>
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">1 Item</div>
              <p className="text-xs text-amber-600 mt-1 font-medium">Pending tax invoice match</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Audit Ledger Rows</span>
              <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">100% Immutable</div>
              <p className="text-xs text-slate-500 mt-1">PostgreSQL audit_logs</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Discrepancy & Verification Table */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Active Audit Verification Ledger</CardTitle>
            <CardDescription className="text-xs">End-to-end reconciliation: Order → Invoice → Dispatch → Ledger</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Audit Log #</TableHead>
                <TableHead>Order Reference</TableHead>
                <TableHead>Trading Entity</TableHead>
                <TableHead>GST Reconciled</TableHead>
                <TableHead>Audit Discrepancy Note</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditLedger.map((a) => (
                <TableRow key={a.auditId}>
                  <TableCell className="font-semibold text-slate-900 font-mono text-xs">{a.auditId}</TableCell>
                  <TableCell className="font-mono text-xs text-brand-600 font-semibold">{a.orderRef}</TableCell>
                  <TableCell className="text-xs font-medium text-slate-800">{a.entity}</TableCell>
                  <TableCell>
                    <Badge variant={a.gstReconciled ? 'success' : 'warning'} dot size="sm">
                      {a.gstReconciled ? 'Reconciled' : 'Pending'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{a.discrepancy}</TableCell>
                  <TableCell className="text-xs font-bold text-slate-900">{a.score}%</TableCell>
                  <TableCell>
                    <Badge variant={a.status === 'Passed' ? 'success' : 'red'} dot size="sm">
                      {a.status}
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
