import React from 'react';
import { ClipboardCheck, CheckSquare } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export const QualityControlPage: React.FC = () => {
  const qcCheckpoints = [
    {
      title: 'Inbound Verification',
      description: 'Physical inspection and bill of lading reconciliation upon warehouse receipt.',
      itemsPassed: 18,
      itemsTotal: 18,
      status: 'Passed',
    },
    {
      title: 'Weight & Dimension Sampling',
      description: 'Automated tare weight audit and dimensional volumetric checks.',
      itemsPassed: 24,
      itemsTotal: 25,
      status: 'Warning',
    },
    {
      title: 'Temperature & Cold Chain Audit',
      description: 'Continuous data logger readings for perishable food and temperature-sensitive inventory.',
      itemsPassed: 40,
      itemsTotal: 40,
      status: 'Passed',
    },
    {
      title: 'Packaging & Seal Integrity',
      description: 'Tamper-evident sealing inspection and barcode readability verification.',
      itemsPassed: 30,
      itemsTotal: 30,
      status: 'Passed',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quality Control (QC)"
        subtitle="Inspection checkpoints, sampling matrices, and physical audit pass criteria."
        breadcrumbs={[{ label: 'Quality Control', href: '/quality-control' }]}
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<ClipboardCheck className="w-4 h-4" />}
            onClick={() => alert('New Quality Inspection checklist initialized')}
          >
            Run New Inspection
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {qcCheckpoints.map((cp, idx) => (
          <Card key={idx} className="border-slate-200">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-brand-600" />
                  <span>{cp.title}</span>
                </CardTitle>
                <Badge variant={cp.status === 'Passed' ? 'success' : 'warning'} dot>
                  {cp.status}
                </Badge>
              </div>
              <CardDescription className="text-xs">{cp.description}</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                <span>Checkpoints verified:</span>
                <span className="font-semibold text-slate-900">
                  {cp.itemsPassed} / {cp.itemsTotal} checks
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
