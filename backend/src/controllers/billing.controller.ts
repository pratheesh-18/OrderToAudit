import { Request, Response } from 'express';
import { InvoiceService } from '../services/invoice.service';
import { DispatchService } from '../services/dispatch.service';
import { PaymentService } from '../services/payment.service';
import {
  createInvoiceFromOrderSchema,
  cancelInvoiceCreditNoteSchema,
  createDispatchSchema,
  recordPaymentSchema,
} from '../validators/billing.validator';

export class BillingController {
  // ---------------- INVOICES ----------------
  static async listInvoices(req: Request, res: Response): Promise<void> {
    try {
      const { status, paymentStatus, financialYear, customerId, search, page, limit } = req.query;
      const result = await InvoiceService.listInvoices({
        status: status as string | undefined,
        paymentStatus: paymentStatus as string | undefined,
        financialYear: financialYear as string | undefined,
        customerId: customerId as string | undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
      });
      res.json({ success: true, data: result.data, pagination: result.pagination });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Failed to fetch invoices.' });
    }
  }

  static async getInvoiceById(req: Request, res: Response): Promise<void> {
    try {
      const invoice = await InvoiceService.getInvoiceById(req.params.id);
      res.json({ success: true, data: invoice });
    } catch (error: any) {
      res.status(404).json({ success: false, message: error.message || 'Invoice not found.' });
    }
  }

  static async createInvoice(req: Request, res: Response): Promise<void> {
    try {
      const validated = createInvoiceFromOrderSchema.parse(req.body);
      const invoice = await InvoiceService.createInvoiceFromOrder(req.user!.id, validated);
      res.status(201).json({
        success: true,
        message: `GST Invoice ${invoice.invoiceNumber} posted successfully.`,
        data: invoice,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to generate invoice.',
      });
    }
  }

  static async cancelWithCreditNote(req: Request, res: Response): Promise<void> {
    try {
      const validated = cancelInvoiceCreditNoteSchema.parse(req.body);
      const result = await InvoiceService.cancelInvoiceWithCreditNote(
        req.user!.id,
        req.params.id,
        validated.reason
      );
      res.json({
        success: true,
        message: `Invoice cancelled via Credit Note ${result.creditNote.creditNoteNumber}.`,
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to issue credit note.',
      });
    }
  }

  static async downloadInvoicePdf(req: Request, res: Response): Promise<void> {
    try {
      const { buffer, filename } = await InvoiceService.generateInvoicePdfBuffer(req.params.id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Failed to generate PDF invoice.',
      });
    }
  }

  // ---------------- DISPATCHES ----------------
  static async listDispatches(req: Request, res: Response): Promise<void> {
    try {
      const { search, page, limit } = req.query;
      const result = await DispatchService.listDispatches({
        search: search as string | undefined,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
      });
      res.json({ success: true, data: result.data, pagination: result.pagination });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Failed to fetch dispatches.' });
    }
  }

  static async createDispatch(req: Request, res: Response): Promise<void> {
    try {
      const validated = createDispatchSchema.parse(req.body);
      const dispatch = await DispatchService.createDispatch(req.user!.id, validated);
      res.status(201).json({
        success: true,
        message: `Dispatch ${dispatch.dispatchNumber} recorded and finished goods stock updated.`,
        data: dispatch,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to post dispatch.',
      });
    }
  }

  // ---------------- PAYMENTS ----------------
  static async listPayments(req: Request, res: Response): Promise<void> {
    try {
      const { invoiceId, customerId, paymentMode, search, page, limit } = req.query;
      const result = await PaymentService.listPayments({
        invoiceId: invoiceId as string | undefined,
        customerId: customerId as string | undefined,
        paymentMode: paymentMode as string | undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
      });
      res.json({ success: true, data: result.data, pagination: result.pagination });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Failed to fetch payments.' });
    }
  }

  static async recordPayment(req: Request, res: Response): Promise<void> {
    try {
      const validated = recordPaymentSchema.parse(req.body);
      const result = await PaymentService.recordPayment(req.user!.id, validated);
      res.status(201).json({
        success: true,
        message: `Payment ${result.payment.paymentNumber} recorded. Outstanding: ₹${Number(
          result.invoice.outstandingAmount
        ).toFixed(2)}.`,
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to record payment.',
      });
    }
  }
}
