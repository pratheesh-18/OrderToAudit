import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { billingService } from '../../services/billing.service';
import { Invoice, Payment, PaymentMode } from '../../types/billing';

export const PaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [openInvoices, setOpenInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [showModal, setShowModal] = useState<boolean>(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchPaymentsAndOpenInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, invRes] = await Promise.all([
        billingService.listPayments({ search: searchTerm || undefined, limit: 50 }),
        billingService.listInvoices({ status: 'POSTED', limit: 50 }),
      ]);
      setPayments(payRes.data);
      const unpaid = invRes.data.filter((i) => Number(i.outstandingAmount) > 0);
      setOpenInvoices(unpaid);
      if (unpaid.length > 0 && !selectedInvoiceId) {
        setSelectedInvoiceId(unpaid[0].id);
        setAmount(Number(unpaid[0].outstandingAmount).toString());
      }
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedInvoiceId]);

  useEffect(() => {
    fetchPaymentsAndOpenInvoices();
  }, [fetchPaymentsAndOpenInvoices]);

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const totalOutstanding = openInvoices.reduce((sum, i) => sum + Number(i.outstandingAmount), 0);

  const selectedInvoice = openInvoices.find((i) => i.id === selectedInvoiceId);

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const parsedAmount = parseFloat(amount);
      if (!selectedInvoiceId || isNaN(parsedAmount) || parsedAmount <= 0) {
        throw new Error('Select an invoice and enter a valid positive amount.');
      }

      const res = await billingService.recordPayment({
        invoiceId: selectedInvoiceId,
        amount: parsedAmount,
        paymentDate,
        paymentMode,
        referenceNumber: referenceNumber || undefined,
        notes: notes || undefined,
      });

      setSuccessMsg(
        `Payment ${res.payment.paymentNumber} of ₹${parsedAmount.toFixed(2)} recorded! Remaining balance: ₹${Number(
          res.invoice.outstandingAmount
        ).toFixed(2)}.`
      );
      setShowModal(false);
      setReferenceNumber('');
      setNotes('');
      fetchPaymentsAndOpenInvoices();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Payments & Receivables"
        subtitle="Record partial or full invoice settlements and track real-time outstanding customer balances."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setErrorMsg('');
              setShowModal(true);
            }}
            className="bg-red-700 hover:bg-red-800 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Record Payment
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

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-emerald-600">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Collected</div>
          <div className="text-2xl font-bold text-slate-900 font-mono mt-1">₹{totalCollected.toFixed(2)}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-red-600">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Outstanding</div>
          <div className="text-2xl font-bold text-red-700 font-mono mt-1">₹{totalOutstanding.toFixed(2)}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">Open / Partial Invoices</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{openInvoices.length}</div>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="p-4 border border-slate-200 flex items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search Payment #, Invoice #, UTR..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
          />
        </div>
        <Button variant="outline" size="sm" onClick={fetchPaymentsAndOpenInvoices}>
          <RefreshCw className="w-3.5 h-3.5 mr-1" />
          Refresh
        </Button>
      </Card>

      {/* Payment History Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Payment #</th>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Mode & Ref</th>
                <th className="py-3 px-4 text-right">Amount Paid</th>
                <th className="py-3 px-4 text-right">Invoice Outstanding</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">Loading payment ledger...</td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">No payments recorded yet.</td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-emerald-700">{p.paymentNumber}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-red-700">{p.invoice?.invoiceNumber}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{p.customer?.name}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {new Date(p.paymentDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="neutral">{p.paymentMode}</Badge>
                      {p.referenceNumber && (
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">{p.referenceNumber}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                      ₹{Number(p.amount).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800">
                      ₹{Number(p.invoice?.outstandingAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {p.invoice?.paymentStatus === 'PAID' ? (
                        <Badge variant="success">Settled</Badge>
                      ) : (
                        <Badge variant="warning">Partial</Badge>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* RECORD PAYMENT MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmitPayment}
            className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4 border border-slate-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-red-700" />
                Record Customer Payment
              </h3>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-4 h-4" /></button>
            </div>

            {openInvoices.length === 0 ? (
              <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-xs">
                All posted GST invoices are fully settled!
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Select Invoice *</label>
                  <select
                    required
                    value={selectedInvoiceId}
                    onChange={(e) => {
                      const inv = openInvoices.find((i) => i.id === e.target.value);
                      setSelectedInvoiceId(e.target.value);
                      if (inv) setAmount(Number(inv.outstandingAmount).toString());
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {openInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} — {inv.customerName} (Due: ₹{Number(inv.outstandingAmount).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedInvoice && (
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs flex justify-between">
                    <span>Grand Total: ₹{Number(selectedInvoice.grandTotal).toFixed(2)}</span>
                    <span className="font-bold text-red-700">
                      Outstanding: ₹{Number(selectedInvoice.outstandingAmount).toFixed(2)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Payment Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={selectedInvoice ? Number(selectedInvoice.outstandingAmount) : undefined}
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Payment Date *</label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Payment Mode *</label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="NEFT_RTGS">NEFT / RTGS</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="CASH">Cash</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">UTR / Cheque Ref</label>
                    <input
                      type="text"
                      placeholder="UTR / Ref #"
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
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
                disabled={submitting || openInvoices.length === 0}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                {submitting ? 'Saving...' : 'Record Payment'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
