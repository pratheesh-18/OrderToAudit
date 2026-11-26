import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Edit2,
  RefreshCw,
  AlertCircle,
  X,
  Building2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { CustomerService } from '../../services/customer.service';
import { Customer, CreateCustomerData } from '../../types/masterData';

const stateList = [
  { name: 'Maharashtra', code: '27' },
  { name: 'Karnataka', code: '29' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Delhi', code: '07' },
  { name: 'Gujarat', code: '24' },
  { name: 'Telangana', code: '36' },
  { name: 'Rajasthan', code: '08' },
  { name: 'Kerala', code: '32' },
];

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState<CreateCustomerData>({
    name: '',
    code: '',
    customerType: 'Retailer',
    phone: '',
    email: '',
    address: '',
    state: 'Maharashtra',
    stateCode: '27',
    gstin: '',
    placeOfSupply: 'Maharashtra',
    isActive: true,
  });

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await CustomerService.list(typeFilter, stateFilter, search);
      setCustomers(data);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to fetch customers');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, stateFilter, search]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleStateChange = (selectedStateName: string) => {
    const matched = stateList.find((s) => s.name === selectedStateName);
    setFormData({
      ...formData,
      state: selectedStateName,
      stateCode: matched ? matched.code : '',
      placeOfSupply: selectedStateName,
    });
  };

  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedId(null);
    setFormError(null);
    setFormData({
      name: '',
      code: '',
      customerType: 'Retailer',
      phone: '',
      email: '',
      address: '',
      state: 'Maharashtra',
      stateCode: '27',
      gstin: '',
      placeOfSupply: 'Maharashtra',
      isActive: true,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (c: Customer) => {
    setIsEditing(true);
    setSelectedId(c.id);
    setFormError(null);
    setFormData({
      name: c.name,
      code: c.code,
      customerType: c.customerType,
      phone: c.phone,
      email: c.email || '',
      address: c.address,
      state: c.state,
      stateCode: c.stateCode,
      gstin: c.gstin || '',
      placeOfSupply: c.placeOfSupply,
      isActive: c.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (isEditing && selectedId) {
        await CustomerService.update(selectedId, formData);
      } else {
        await CustomerService.create(formData);
      }
      setShowModal(false);
      await fetchCustomers();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (c: Customer) => {
    const action = c.isActive ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} customer ${c.name} (${c.code})?`)) return;

    try {
      await CustomerService.toggleStatus(c.id, !c.isActive);
      await fetchCustomers();
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Failed to toggle status');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Master Management"
        subtitle="Manage trade buyers, distributors, retailers, GSTIN registrations, and tax places of supply."
        breadcrumbs={[{ label: 'Master Data' }, { label: 'Customers' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={fetchCustomers}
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
              Add New Customer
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
                placeholder="Search by customer name, code, GSTIN, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Filter className="w-3.5 h-3.5" />
                <span>Type:</span>
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ALL">All Types</option>
                <option value="Retailer">Retailer</option>
                <option value="Distributor">Distributor</option>
              </select>

              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ALL">All States</option>
                {stateList.map((s) => (
                  <option key={s.code} value={s.name}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Customers Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer Code</TableHead>
                <TableHead>Customer Name</TableHead>
                <TableHead>Category Type</TableHead>
                <TableHead>Contact Phone</TableHead>
                <TableHead>State & Code</TableHead>
                <TableHead>GSTIN / Tax ID</TableHead>
                <TableHead>Place of Supply</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-slate-400">
                    {loading ? 'Loading customers from PostgreSQL...' : 'No customers found.'}
                  </TableCell>
                </TableRow>
              ) : (
                customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs font-bold text-slate-900">
                      {c.code}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{c.address}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.customerType === 'Distributor' ? 'info' : 'neutral'} size="sm">
                        {c.customerType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700 font-mono">{c.phone}</TableCell>
                    <TableCell className="text-xs text-slate-700">
                      <span>{c.state}</span>{' '}
                      <span className="font-mono text-[11px] bg-slate-100 px-1 py-0.2 rounded font-bold text-slate-600">
                        {c.stateCode}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-slate-600">
                      {c.gstin || <span className="text-slate-400 italic">Unregistered</span>}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{c.placeOfSupply}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          c.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {c.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        <span>{c.isActive ? 'Active' : 'Disabled'}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(c)}
                          title="Edit Customer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant={c.isActive ? 'ghost' : 'outline'}
                          size="sm"
                          className={c.isActive ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700'}
                          onClick={() => handleToggleStatus(c)}
                          title={c.isActive ? 'Deactivate Customer' : 'Activate Customer'}
                        >
                          {c.isActive ? 'Deactivate' : 'Activate'}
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

      {/* CREATE / EDIT CUSTOMER MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <Building2 className="w-5 h-5 text-brand-600" />
                <span>{isEditing ? 'Edit Customer Registration' : 'Register New Commercial Buyer'}</span>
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
                  label="Customer / Buyer Name"
                  required
                  placeholder="e.g. Metro Supermarkets Ltd"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                <Input
                  label="Customer Code"
                  required
                  placeholder="e.g. CUST-RET-01"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Customer Type
                  </label>
                  <select
                    value={formData.customerType}
                    onChange={(e) => setFormData({ ...formData, customerType: e.target.value as any })}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="Retailer">Retailer (Direct Store / Grocer)</option>
                    <option value="Distributor">Distributor (Wholesale / Hub)</option>
                  </select>
                </div>
                <Input
                  label="Contact Phone"
                  required
                  placeholder="+91 98000 00000"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="orders@company.com"
                  value={formData.email || ''}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
                <Input
                  label="GSTIN (15 Digits)"
                  placeholder="27AAACM1234F1Z5"
                  value={formData.gstin || ''}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Operating State
                  </label>
                  <select
                    value={formData.state}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {stateList.map((s) => (
                      <option key={s.code} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="State Code"
                  disabled
                  value={formData.stateCode}
                  helperText="Auto-assigned based on State"
                />
                <Input
                  label="Place of Supply"
                  required
                  value={formData.placeOfSupply}
                  onChange={(e) => setFormData({ ...formData, placeOfSupply: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                  Billing & Delivery Address
                </label>
                <textarea
                  rows={2}
                  required
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Street address, building, industrial park, pincode..."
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
                  {isEditing ? 'Save Customer' : 'Register Customer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
