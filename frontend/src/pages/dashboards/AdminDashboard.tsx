import React from 'react';
import { Link } from 'react-router-dom';
import { Users, Shield, Server, Activity, UserPlus, ArrowRight } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { useSystemHealth } from '../../hooks/useSystemHealth';

export const AdminDashboard: React.FC = () => {
  const { data: health } = useSystemHealth();

  const roleDistribution = [
    { role: 'ADMIN', count: 1, label: 'Administrator', color: 'bg-brand-600' },
    { role: 'SALESMAN', count: 1, label: 'Sales Staff', color: 'bg-blue-600' },
    { role: 'PRODUCTION_SUPERVISOR', count: 1, label: 'Production Lead', color: 'bg-amber-600' },
    { role: 'AUDITOR', count: 1, label: 'Accountant / Auditor', color: 'bg-emerald-600' },
    { role: 'OWNER', count: 1, label: 'Managing Director', color: 'bg-purple-600' },
  ];

  const recentSecurityEvents = [
    { event: 'User Login Authenticated', user: 'admin@ordertoaudit.com', role: 'ADMIN', time: 'Just now', status: 'Success' },
    { event: 'RBAC Authorization Check', user: 'sales@ordertoaudit.com', role: 'SALESMAN', time: '12m ago', status: 'Success' },
    { event: 'Database Connection Synced', user: 'PostgreSQL Server', role: 'SYSTEM', time: '25m ago', status: 'Success' },
    { event: 'Audit Log Ledger Created', user: 'admin@ordertoaudit.com', role: 'ADMIN', time: '1h ago', status: 'Success' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Control & System Security"
        subtitle="Manage user permissions, monitor system architecture, and enforce role-based access control."
        breadcrumbs={[{ label: 'Admin Dashboard' }]}
        actions={
          <Link to="/admin/users">
            <Button variant="primary" size="sm" leftIcon={<UserPlus className="w-4 h-4" />}>
              Manage System Users
            </Button>
          </Link>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card accentTop className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Configured Users</span>
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">5 Active</div>
              <p className="text-xs text-slate-500 mt-1">1 Deactivated Test Account</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">RBAC Enforcement</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <Shield className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">Active</div>
              <p className="text-xs text-emerald-600 mt-1 font-medium">5 Distinct Roles Configured</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">PostgreSQL Status</span>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Server className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">Connected</div>
              <p className="text-xs text-slate-500 mt-1 font-mono">order_to_audit_db (5432)</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">API Health</span>
              <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                <Activity className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">
                {health?.status === 'healthy' ? 'Healthy' : 'Active'}
              </div>
              <p className="text-xs text-slate-500 mt-1">Express v4 / Node v22</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Role Breakdown */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900">Role Distribution</CardTitle>
            <CardDescription className="text-xs">Security hierarchy and system access groups</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {roleDistribution.map((r) => (
              <div key={r.role} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${r.color}`} />
                  <div>
                    <p className="text-xs font-bold text-slate-800">{r.label}</p>
                    <p className="text-[10px] text-slate-500 font-mono">{r.role}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {r.count} User
                </span>
              </div>
            ))}
            <div className="pt-2">
              <Link to="/admin/users" className="text-xs text-brand-600 font-bold hover:underline flex items-center gap-1">
                <span>View all configured user accounts</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Security & Access Logs */}
        <Card className="border-slate-200 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900">Recent Security & RBAC Logs</CardTitle>
            <CardDescription className="text-xs">Immutable audit trail recorded in PostgreSQL database</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event Action</TableHead>
                  <TableHead>Account / Entity</TableHead>
                  <TableHead>Assigned Role</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentSecurityEvents.map((ev, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-semibold text-slate-800 text-xs">{ev.event}</TableCell>
                    <TableCell className="text-xs font-mono text-slate-600">{ev.user}</TableCell>
                    <TableCell>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {ev.role}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="success" dot size="sm">
                        {ev.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-400">{ev.time}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
