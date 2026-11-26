import React, { useState } from 'react';
import { Search, Plus, CheckCircle2, AlertTriangle, Download } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { formatDate } from '../utils/formatters';

const initialAudits = [
  {
    id: 'AUD-8801',
    orderNumber: 'ORD-10491',
    auditorName: 'Pratheesh (Lead Auditor)',
    score: 98,
    status: 'Passed',
    stage: 'Final Sign-off',
    findings: 0,
    timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
  },
  {
    id: 'AUD-8802',
    orderNumber: 'ORD-10492',
    auditorName: 'Senior Auditor S. Kumar',
    score: 84,
    status: 'Action Required',
    stage: 'Discrepancy Resolution',
    findings: 2,
    timestamp: new Date(Date.now() - 1000 * 60 * 110).toISOString(),
  },
  {
    id: 'AUD-8803',
    orderNumber: 'ORD-10493',
    auditorName: 'Pratheesh (Lead Auditor)',
    score: 62,
    status: 'Escalated',
    stage: 'Manager Escalation',
    findings: 4,
    timestamp: new Date(Date.now() - 1000 * 60 * 250).toISOString(),
  },
  {
    id: 'AUD-8804',
    orderNumber: 'ORD-10494',
    auditorName: 'Quality Specialist R. Patel',
    score: 100,
    status: 'Passed',
    stage: 'Archived',
    findings: 0,
    timestamp: new Date(Date.now() - 1000 * 60 * 480).toISOString(),
  },
];

export const AuditsPage: React.FC = () => {
  const [search, setSearch] = useState('');

  const filteredAudits = initialAudits.filter(
    (a) =>
      a.id.toLowerCase().includes(search.toLowerCase()) ||
      a.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      a.auditorName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Compliance Management"
        subtitle="Rigorous inspection logs, discrepancy detection, and regulatory compliance verification."
        breadcrumbs={[{ label: 'Audits', href: '/audits' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="w-4 h-4 text-slate-500" />}
              onClick={() => alert('Audit logs downloaded as PDF')}
            >
              Export Logs
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => alert('New Audit session initiated')}
            >
              Start New Audit
            </Button>
          </>
        }
      />

      {/* Filter and Overview */}
      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:max-w-md">
              <Input
                placeholder="Search audit ID, order reference, auditor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" /> 2 Passed
              </span>
              <span className="flex items-center gap-1.5 font-medium text-amber-600">
                <AlertTriangle className="w-4 h-4" /> 1 Action Required
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Audits Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Audit Log #</TableHead>
                <TableHead>Linked Order</TableHead>
                <TableHead>Auditor In-Charge</TableHead>
                <TableHead>Compliance Score</TableHead>
                <TableHead>Findings</TableHead>
                <TableHead>Audit Status</TableHead>
                <TableHead>Inspection Stage</TableHead>
                <TableHead>Date Logged</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAudits.map((audit) => (
                <TableRow key={audit.id}>
                  <TableCell className="font-semibold text-slate-900 font-mono text-xs">
                    {audit.id}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-brand-600 font-semibold">
                    {audit.orderNumber}
                  </TableCell>
                  <TableCell className="font-medium text-slate-800 text-xs">
                    {audit.auditorName}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`font-bold text-xs ${
                        audit.score >= 90
                          ? 'text-emerald-600'
                          : audit.score >= 75
                          ? 'text-amber-600'
                          : 'text-red-600'
                      }`}
                    >
                      {audit.score}%
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">
                    {audit.findings > 0 ? (
                      <span className="text-red-600 font-semibold">{audit.findings} issue(s)</span>
                    ) : (
                      <span className="text-slate-400">None</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        audit.status === 'Passed'
                          ? 'success'
                          : audit.status === 'Escalated'
                          ? 'red'
                          : 'warning'
                      }
                      dot
                    >
                      {audit.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{audit.stage}</TableCell>
                  <TableCell className="text-xs text-slate-400">{formatDate(audit.timestamp)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => alert(`Opening audit report for ${audit.id}`)}
                    >
                      Report
                    </Button>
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
