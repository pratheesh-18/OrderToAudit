import React, { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  X,
  Search,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { billingService } from '../../services/billing.service';
import { Dispatch, Invoice } from '../../types/billing';

export const DispatchPage: React.FC = () => {
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [showModal, setShowModal] = useState<boolean>(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [dispatchQtys, setDispatchQtys] = useState<Record<string, number>>({});
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [transporter, setTransporter] = useState<string>('');
  const [lrNumber, setLrNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchDispatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billingService.listDispatches({ search: searchTerm || undefined, limit: 50 });
      setDispatches(res.data);
    } catch (err) {
      console.error('Failed to load dispatches:', err);
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  const fetchDispatchableInvoices = async () => {
    try {
      const res = await billingService.listInvoices({ status: 'POSTED', limit: 50 });
      const pending = res.data.filter((inv) =>
        inv.items.some((i) => Number(i.dispatchedQuantity) < Number(i.quantity))
      );
      setInvoices(pending);
      if (pending.length > 0) {
        selectInvoiceForDispatch(pending[0]);
      }
    } catch (err) {
      console.error('Failed to load dispatchable invoices:', err);
    }
  };

  const selectInvoiceForDispatch = (inv: Invoice) => {
    setSelectedInvoiceId(inv.id);
    const map: Record<string, number> = {};
    inv.items.forEach((i) => {
      const remaining = Math.max(0, Number(i.quantity) - Number(i.dispatchedQuantity));
      map[i.productId] = remaining;
    });
    setDispatchQtys(map);
  };

  useEffect(() => {
    fetchDispatches();
  }, [fetchDispatches]);

  const handleOpenCreate = () => {
    setErrorMsg('');
    fetchDispatchableInvoices();
    setShowModal(true);
  };

  const selectedInvoice = invoices.find((i) => i.id === selectedInvoiceId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    const items = Object.entries(dispatchQtys)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => ({ productId, quantity }));

    if (items.length === 0) {
      setErrorMsg('Enter at least one positive dispatch quantity.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const dsp = await billingService.createDispatch({
        invoiceId: selectedInvoice.id,
        vehicleNumber: vehicleNumber || undefined,
        transporter: transporter || undefined,
        lrNumber: lrNumber || undefined,
        notes: notes || undefined,
        items,
      });

      setSuccessMsg(
        `Dispatch ${dsp.dispatchNumber} posted! Finished goods inventory updated and recorded in stock ledger.`
      );
      setShowModal(false);
      setVehicleNumber('');
      setTransporter('');
      setLrNumber('');
      setNotes('');
      fetchDispatches();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Dispatch failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dispatch Management"
        subtitle="Execute full or partial dispatches against posted GST invoices and deduct finished goods stock."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreate}
            className="bg-red-700 hover:bg-red-800 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Record Dispatch
          </Button>
        }
      />

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      <Card className="p-4 border border-slate-200 flex items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search Dispatch #, Vehicle #, Transporter..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
          />
        </div>
        <Button variant="outline" size="sm" onClick={fetchDispatches}>
          <RefreshCw className="w-3.5 h-3.5 mr-1" />
          Refresh
        </Button>
      </Card>

      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Dispatch #</th>
                <th className="py-3 px-4">Invoice / Order</th>
                <th className="py-3 px-4">Dispatch Date</th>
                <th className="py-3 px-4">Vehicle & Transporter</th>
                <th className="py-3 px-4">Dispatched Items</th>
                <th className="py-3 px-4">Dispatched By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">Loading dispatch records...</td>
                </tr>
              ) : dispatches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">No dispatches recorded yet.</td>
                </tr>
              ) : (
                dispatches.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-red-700">{d.dispatchNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">
                        {d.invoice?.invoiceNumber || d.salesOrder?.orderNumber || '-'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {d.invoice?.customerName || d.salesOrder?.customer?.name}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {new Date(d.dispatchDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-slate-800">{d.vehicleNumber || 'Self / Local'}</div>
                      <div className="text-[11px] text-slate-500">{d.transporter || '-'}</div>
                    </td>
                    <td className="py-3 px-4 space-y-0.5">
                      {d.items.map((item) => (
                        <div key={item.id} className="text-xs">
                          <span className="font-semibold">{item.product?.name}</span>:{' '}
                          <Badge variant="success">
                            {Number(item.quantity)} {item.unit}
                          </Badge>
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{d.dispatchedBy?.name || 'Admin'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* CREATE DISPATCH MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-5 space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-red-700" />
                Record Warehouse Dispatch
              </h3>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-4 h-4" /></button>
            </div>

            {invoices.length === 0 ? (
              <div className="p-4 bg-amber-50 text-amber-800 rounded-lg text-xs">
                All posted GST invoices have already been 100% dispatched.
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Posted GST Invoice *
                  </label>
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => {
                      const inv = invoices.find((i) => i.id === e.target.value);
                      if (inv) selectInvoiceForDispatch(inv);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {invoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} — {inv.customerName}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedInvoice && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-[10px] uppercase">
                        <tr>
                          <th className="py-2 px-3">Product</th>
                          <th className="py-2 px-3 text-right">Invoiced</th>
                          <th className="py-2 px-3 text-right">Already Sent</th>
                          <th className="py-2 px-3 text-right">Remaining</th>
                          <th className="py-2 px-3 text-right">Dispatch Now</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedInvoice.items.map((item) => {
                          const remaining = Math.max(
                            0,
                            Number(item.quantity) - Number(item.dispatchedQuantity)
                          );
                          return (
                            <tr key={item.id}>
                              <td className="py-2 px-3 font-semibold">{item.productName}</td>
                              <td className="py-2 px-3 text-right font-mono">{Number(item.quantity)}</td>
                              <td className="py-2 px-3 text-right font-mono text-slate-500">
                                {Number(item.dispatchedQuantity)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-red-700">
                                {remaining} {item.unit}
                              </td>
                              <td className="py-2 px-3 text-right">
                                <input
                                  type="number"
                                  min="0"
                                  max={remaining}
                                  step="1"
                                  value={dispatchQtys[item.productId] ?? 0}
                                  onChange={(e) =>
                                    setDispatchQtys((prev) => ({
                                      ...prev,
                                      [item.productId]: parseFloat(e.target.value) || 0,
                                    }))
                                  }
                                  className="w-20 text-right px-2 py-1 border border-slate-300 rounded font-mono font-bold"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Vehicle Number</label>
                    <input
                      type="text"
                      placeholder="TN-01-AB-1234"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Transporter</label>
                    <input
                      type="text"
                      placeholder="FastTrack Logistics"
                      value={transporter}
                      onChange={(e) => setTransporter(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">LR / Docket Ref</label>
                    <input
                      type="text"
                      placeholder="LR-99201"
                      value={lrNumber}
                      onChange={(e) => setLrNumber(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={submitting || invoices.length === 0}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                {submitting ? 'Dispatching...' : 'Post Dispatch & Deduct Stock'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
