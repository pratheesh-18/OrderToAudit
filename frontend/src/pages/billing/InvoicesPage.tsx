import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Download,
  Eye,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  X,
  Printer,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { billingService } from '../../services/billing.service';
import { salesOrderService } from '../../services/salesOrder.service';
import { Invoice } from '../../types/billing';
import { SalesOrder } from '../../types/salesOrder';
import { useAuth } from '../../hooks/useAuth';

export const InvoicesPage: React.FC = () => {
  const { user } = useAuth();
  const canIssueInvoice = user?.role === 'ADMIN' || user?.role === 'AUDITOR' || user?.role === 'OWNER';

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [approvedOrders, setApprovedOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [invoiceNotes, setInvoiceNotes] = useState<string>('');

  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);

  const [showCreditNoteModal, setShowCreditNoteModal] = useState<boolean>(false);
  const [creditNoteReason, setCreditNoteReason] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billingService.listInvoices({
        status: statusFilter || undefined,
        paymentStatus: paymentStatusFilter || undefined,
        search: searchTerm || undefined,
        limit: 50,
      });
      setInvoices(res.data);
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, paymentStatusFilter, searchTerm]);

  const fetchApprovedOrders = async () => {
    try {
      const res = await salesOrderService.listOrders({ status: 'APPROVED', limit: 50 });
      setApprovedOrders(res.data);
      if (res.data.length > 0) setSelectedOrderId(res.data[0].id);
    } catch (err) {
      console.error('Failed to fetch approved orders:', err);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleOpenCreate = () => {
    setErrorMsg('');
    fetchApprovedOrders();
    setShowCreateModal(true);
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const inv = await billingService.createInvoiceFromOrder({
        salesOrderId: selectedOrderId,
        notes: invoiceNotes || undefined,
      });
      setSuccessMsg(`GST Invoice ${inv.invoiceNumber} generated and posted successfully.`);
      setShowCreateModal(false);
      setInvoiceNotes('');
      fetchInvoices();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to generate invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPreview = async (id: string) => {
    try {
      const full = await billingService.getInvoiceById(id);
      setPreviewInvoice(full);
      setShowPreviewModal(true);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load invoice preview.');
    }
  };

  const handleDownloadPdf = async (inv: Invoice) => {
    try {
      await billingService.downloadInvoicePdf(inv.id, inv.invoiceNumber);
    } catch (err: any) {
      setErrorMsg('Failed to download PDF invoice.');
    }
  };

  const handleCancelCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewInvoice) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await billingService.cancelWithCreditNote(previewInvoice.id, creditNoteReason);
      setPreviewInvoice(res.invoice);
      setShowCreditNoteModal(false);
      setCreditNoteReason('');
      setSuccessMsg(`Invoice cancelled via Credit Note ${res.creditNote.creditNoteNumber}.`);
      fetchInvoices();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to issue credit note.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderPaymentBadge = (status: string) => {
    if (status === 'PAID') return <Badge variant="success">Paid</Badge>;
    if (status === 'PARTIALLY_PAID') return <Badge variant="warning">Partial Paid</Badge>;
    return <Badge variant="red">Unpaid</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="GST Tax Invoices"
        subtitle="Generate FY-numbered GST invoices (CGST/SGST or IGST), preview & download PDFs, and cancel via credit notes."
        actions={
          canIssueInvoice && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreate}
              className="bg-red-700 hover:bg-red-800 text-white"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Generate GST Invoice
            </Button>
          )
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

      {/* Filter Bar */}
      <Card className="p-4 border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Invoice #, Customer, GSTIN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
            >
              <option value="">All Invoice Statuses</option>
              <option value="POSTED">Posted</option>
              <option value="CANCELLED_BY_CREDIT_NOTE">Cancelled (Credit Note)</option>
            </select>
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
            >
              <option value="">All Payment Statuses</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
          <Button variant="outline" size="sm" onClick={fetchInvoices}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            Refresh
          </Button>
        </div>
      </Card>

      {/* Invoices Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Invoice # (FY)</th>
                <th className="py-3 px-4">Customer & Place of Supply</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Taxable</th>
                <th className="py-3 px-4 text-right">GST Split</th>
                <th className="py-3 px-4 text-right">Grand Total</th>
                <th className="py-3 px-4 text-right">Outstanding</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">Loading GST invoices...</td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">No invoices generated yet.</td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-red-700">{inv.invoiceNumber}</div>
                      <div className="text-[10px] text-slate-500">FY {inv.financialYear}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{inv.customerName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {inv.isInterstate ? 'Interstate (IGST)' : 'Intra-State (CGST+SGST)'} • {inv.placeOfSupply}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {new Date(inv.invoiceDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">₹{Number(inv.taxableTotal).toFixed(2)}</td>
                    <td className="py-3 px-4 text-right font-mono text-[11px]">
                      {inv.isInterstate ? (
                        <span>IGST: ₹{Number(inv.igstTotal).toFixed(2)}</span>
                      ) : (
                        <span>
                          C: ₹{Number(inv.cgstTotal).toFixed(2)} | S: ₹{Number(inv.sgstTotal).toFixed(2)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{Number(inv.grandTotal).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-red-700">
                      ₹{Number(inv.outstandingAmount).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center space-y-1">
                      <div>
                        {inv.status === 'CANCELLED_BY_CREDIT_NOTE' ? (
                          <Badge variant="red">Cancelled (CN)</Badge>
                        ) : (
                          renderPaymentBadge(inv.paymentStatus)
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          title="Preview Tax Invoice"
                          onClick={() => handleOpenPreview(inv.id)}
                          className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          title="Download PDF Invoice"
                          onClick={() => handleDownloadPdf(inv)}
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL: GENERATE GST INVOICE FROM APPROVED ORDER */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateInvoice}
            className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4 border border-slate-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-red-700" />
                Generate GST Tax Invoice
              </h3>
              <button type="button" onClick={() => setShowCreateModal(false)}><X className="w-4 h-4" /></button>
            </div>

            {approvedOrders.length === 0 ? (
              <div className="p-3 bg-amber-50 text-amber-800 rounded-lg text-xs">
                No APPROVED sales orders available to invoice. Approve a pending sales order first.
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Approved Sales Order *
                  </label>
                  <select
                    required
                    value={selectedOrderId}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {approvedOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.customer?.name} ({o.customer?.state}) — ₹{Number(o.totalAmount).toFixed(2)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Invoice Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Standard 30-day credit terms"
                    value={invoiceNotes}
                    onChange={(e) => setInvoiceNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={submitting || approvedOrders.length === 0}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                {submitting ? 'Generating...' : 'Post GST Invoice'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: TAX INVOICE PDF PREVIEW & CREDIT NOTE */}
      {showPreviewModal && previewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-red-700" />
                <span className="font-bold text-sm text-slate-900">
                  Tax Invoice Preview — {previewInvoice.invoiceNumber}
                </span>
              </div>
              <button onClick={() => setShowPreviewModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            {/* Printable Invoice Sheet */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs bg-white">
              <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-red-700 uppercase">Tax Invoice</h2>
                  <div className="font-bold text-slate-900 mt-1">{previewInvoice.sellerName}</div>
                  <div className="text-slate-600 max-w-xs">{previewInvoice.sellerAddress}</div>
                  <div className="font-mono text-slate-700 mt-1">
                    GSTIN: {previewInvoice.sellerGstin} | State: {previewInvoice.sellerState} ({previewInvoice.sellerStateCode})
                  </div>
                </div>

                <div className="text-left sm:text-right space-y-1">
                  <div className="font-mono font-bold text-sm text-slate-900">{previewInvoice.invoiceNumber}</div>
                  <div>Financial Year: {previewInvoice.financialYear}</div>
                  <div>Date: {new Date(previewInvoice.invoiceDate).toLocaleDateString()}</div>
                  <div className="font-semibold text-red-700">
                    {previewInvoice.isInterstate ? 'Interstate Supply (IGST)' : 'Intra-State Supply (CGST + SGST)'}
                  </div>
                  {previewInvoice.creditNote && (
                    <div className="px-2 py-1 bg-red-100 text-red-800 rounded font-bold inline-block">
                      Cancelled by {previewInvoice.creditNote.creditNoteNumber}
                    </div>
                  )}
                </div>
              </div>

              {/* Customer Details */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Billed To</div>
                <div className="font-bold text-slate-900 text-sm">{previewInvoice.customerName}</div>
                <div className="text-slate-600">{previewInvoice.customerAddress}</div>
                <div className="font-mono text-slate-700 mt-1">
                  GSTIN: {previewInvoice.customerGstin || 'Unregistered'} | Place of Supply:{' '}
                  {previewInvoice.placeOfSupply} ({previewInvoice.customerStateCode})
                </div>
              </div>

              {/* HSN & Tax Breakdown Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-red-700 text-white uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Product</th>
                      <th className="py-2 px-3">HSN</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                      <th className="py-2 px-3 text-right">Rate</th>
                      <th className="py-2 px-3 text-right">Taxable</th>
                      {previewInvoice.isInterstate ? (
                        <th className="py-2 px-3 text-right">IGST</th>
                      ) : (
                        <>
                          <th className="py-2 px-3 text-right">CGST</th>
                          <th className="py-2 px-3 text-right">SGST</th>
                        </>
                      )}
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewInvoice.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 px-3 font-semibold">{item.productName}</td>
                        <td className="py-2 px-3 font-mono">{item.hsnCode}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {Number(item.quantity)} {item.unit}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">₹{Number(item.rate).toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-mono">₹{Number(item.taxableValue).toFixed(2)}</td>
                        {previewInvoice.isInterstate ? (
                          <td className="py-2 px-3 text-right font-mono">
                            ₹{Number(item.igstAmount).toFixed(2)} ({Number(item.igstRate)}%)
                          </td>
                        ) : (
                          <>
                            <td className="py-2 px-3 text-right font-mono">
                              ₹{Number(item.cgstAmount).toFixed(2)} ({Number(item.cgstRate)}%)
                            </td>
                            <td className="py-2 px-3 text-right font-mono">
                              ₹{Number(item.sgstAmount).toFixed(2)} ({Number(item.sgstRate)}%)
                            </td>
                          </>
                        )}
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          ₹{Number(item.lineTotal).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end text-right">
                <div className="space-y-1 w-64">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Taxable Total:</span>
                    <span className="font-mono">₹{Number(previewInvoice.taxableTotal).toFixed(2)}</span>
                  </div>
                  {previewInvoice.isInterstate ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500">IGST Total:</span>
                      <span className="font-mono">₹{Number(previewInvoice.igstTotal).toFixed(2)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">CGST Total:</span>
                        <span className="font-mono">₹{Number(previewInvoice.cgstTotal).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">SGST Total:</span>
                        <span className="font-mono">₹{Number(previewInvoice.sgstTotal).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between font-bold text-sm text-red-700 border-t border-slate-200 pt-1">
                    <span>Grand Total:</span>
                    <span className="font-mono">₹{Number(previewInvoice.grandTotal).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Paid:</span>
                    <span className="font-mono">₹{Number(previewInvoice.paidAmount).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Outstanding:</span>
                    <span className="font-mono">₹{Number(previewInvoice.outstandingAmount).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowPreviewModal(false)}>
                Close
              </Button>
              <div className="flex items-center gap-2">
                {canIssueInvoice &&
                  previewInvoice.status === 'POSTED' &&
                  Number(previewInvoice.paidAmount) === 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowCreditNoteModal(true)}
                      className="border-red-300 text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      Cancel via Credit Note
                    </Button>
                  )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleDownloadPdf(previewInvoice)}
                  className="bg-red-700 hover:bg-red-800 text-white"
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  Download PDF Invoice
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREDIT NOTE CANCELLATION */}
      {showCreditNoteModal && previewInvoice && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCancelCreditNote}
            className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4 border border-slate-200"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Cancel Invoice {previewInvoice.invoiceNumber} via Credit Note
            </h3>
            <p className="text-xs text-slate-500">
              Posted GST invoices cannot be deleted. Issuing a credit note preserves the full financial audit trail.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cancellation Reason *</label>
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="e.g. Order cancelled by customer prior to dispatch..."
                value={creditNoteReason}
                onChange={(e) => setCreditNoteReason(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowCreditNoteModal(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={submitting} className="bg-red-700 text-white">
                Issue Credit Note
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
