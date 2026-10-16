import { parse } from 'csv-parse/sync';
import * as xlsx from 'xlsx';
import { db, runInTransaction } from '../db';
import { SalesOrder } from '../types';

export interface ImportRow {
  externalOrderId: string;
  orderDate: string;
  customerName: string;
  customerEmail?: string;
  deliveryStatus: 'DELIVERED' | 'RETURNED' | 'CANCELLED';
  paymentStatus?: 'PAID' | 'UNPAID' | 'PARTIAL';
  grossSalesPaise: number;
  discountPaise?: number;
  taxPaise?: number;
  netSalesPaise: number;
  cogsPaise: number;
  costSource?: 'IMPORTED_PORTAL' | 'STANDARD_COST' | 'PENDING_REVIEW';
}

export interface ImportPreviewResult {
  totalRows: number;
  validRows: ImportRow[];
  duplicates: Array<{ externalOrderId: string; existingRecordDate: string; rowNumber: number }>;
  errors: Array<{ rowNumber: number; reason: string }>;
}

export interface ImportCommitResult {
  batchId: string;
  totalRecords: number;
  successfulRecords: number;
  skippedRecords: number;
  errors: string[];
}

export class ImportService {
  /**
   * Parses CSV or Excel file buffer and produces a validation preview
   */
  public static previewImport(fileBuffer: Buffer, fileName: string): ImportPreviewResult {
    let rawRows: any[] = [];

    if (fileName.endsWith('.csv')) {
      const content = fileBuffer.toString('utf-8');
      rawRows = parse(content, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      });
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      const workbook = xlsx.read(fileBuffer, { type: 'buffer' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      rawRows = xlsx.utils.sheet_to_json(worksheet);
    } else {
      throw new Error('Unsupported file format. Please upload a .csv or .xlsx file.');
    }

    const validRows: ImportRow[] = [];
    const duplicates: Array<{ externalOrderId: string; existingRecordDate: string; rowNumber: number }> = [];
    const errors: Array<{ rowNumber: number; reason: string }> = [];

    // Query existing order IDs for idempotency check
    const existingOrders = new Map<string, string>();
    const existingRows = db.prepare('SELECT external_order_id, order_date FROM sales_orders').all() as any[];
    for (const row of existingRows) {
      existingOrders.set(row.external_order_id.toLowerCase(), row.order_date);
    }

    rawRows.forEach((row, idx) => {
      const rowNum = idx + 2; // 1-based + header
      const orderId = String(row['Order ID'] || row['order_id'] || row['External ID'] || row['external_order_id'] || '').trim();

      if (!orderId) {
        errors.push({ rowNumber: rowNum, reason: 'Missing Order ID / External Order ID' });
        return;
      }

      if (existingOrders.has(orderId.toLowerCase())) {
        duplicates.push({
          externalOrderId: orderId,
          existingRecordDate: existingOrders.get(orderId.toLowerCase())!,
          rowNumber: rowNum
        });
        return;
      }

      const orderDate = String(row['Order Date'] || row['order_date'] || row['Date'] || '').trim();
      if (!orderDate) {
        errors.push({ rowNumber: rowNum, reason: 'Missing Order Date' });
        return;
      }

      const customerName = String(row['Customer Name'] || row['customer_name'] || row['Customer'] || 'Student Customer').trim();
      const statusRaw = String(row['Delivery Status'] || row['delivery_status'] || row['Status'] || 'DELIVERED').toUpperCase().trim();
      const deliveryStatus: 'DELIVERED' | 'RETURNED' | 'CANCELLED' = 
        statusRaw === 'RETURNED' ? 'RETURNED' : statusRaw === 'CANCELLED' ? 'CANCELLED' : 'DELIVERED';

      // Parse amounts (Support INR formatted strings like ₹1,200.00 or numbers)
      const parseAmount = (val: any): number => {
        if (!val) return 0;
        const cleaned = String(val).replace(/[^0-9.-]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? 0 : Math.round(num * 100);
      };

      const grossSalesPaise = parseAmount(row['Gross Sales'] || row['gross_sales'] || row['Total Amount'] || row['total_amount']);
      const discountPaise = parseAmount(row['Discount'] || row['discount']);
      const taxPaise = parseAmount(row['Tax'] || row['tax'] || row['GST'] || row['gst']);
      const netSalesPaise = parseAmount(row['Net Sales'] || row['net_sales']) || (grossSalesPaise - discountPaise);
      const cogsPaise = parseAmount(row['Cost of Goods Sold'] || row['cogs'] || row['Component Cost'] || row['inventory_cost']);

      const paymentStatusRaw = String(row['Payment Status'] || row['payment_status'] || 'PAID').toUpperCase().trim();
      const paymentStatus: 'PAID' | 'UNPAID' | 'PARTIAL' = 
        paymentStatusRaw === 'UNPAID' ? 'UNPAID' : paymentStatusRaw === 'PARTIAL' ? 'PARTIAL' : 'PAID';

      validRows.push({
        externalOrderId: orderId,
        orderDate,
        customerName,
        customerEmail: row['Customer Email'] || row['customer_email'],
        deliveryStatus,
        paymentStatus,
        grossSalesPaise,
        discountPaise,
        taxPaise,
        netSalesPaise,
        cogsPaise,
        costSource: cogsPaise > 0 ? 'IMPORTED_PORTAL' : 'PENDING_REVIEW'
      });
    });

    return {
      totalRows: rawRows.length,
      validRows,
      duplicates,
      errors
    };
  }

  /**
   * Commits an imported batch into sales_orders
   */
  public static commitImport(input: {
    fileName: string;
    rows: ImportRow[];
    createdBy: string;
  }): ImportCommitResult {
    const batchId = 'batch-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

    return runInTransaction(() => {
      let successfulCount = 0;
      let skippedCount = 0;
      const errors: string[] = [];

      const insertOrder = db.prepare(`
        INSERT OR IGNORE INTO sales_orders
        (id, external_order_id, order_date, customer_name, customer_email, delivery_status, payment_status, gross_sales_paise, discount_paise, tax_paise, net_sales_paise, cogs_paise, cost_source, import_batch_id, source_system)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'IMPORTED_CSV_XLSX')
      `);

      for (const row of input.rows) {
        const orderId = 'ord-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
        const result = insertOrder.run(
          orderId,
          row.externalOrderId,
          row.orderDate,
          row.customerName,
          row.customerEmail || null,
          row.deliveryStatus,
          row.paymentStatus || 'PAID',
          row.grossSalesPaise,
          row.discountPaise || 0,
          row.taxPaise || 0,
          row.netSalesPaise,
          row.cogsPaise,
          row.costSource || 'IMPORTED_PORTAL',
          batchId
        );

        if (result.changes > 0) {
          successfulCount++;
        } else {
          skippedCount++;
        }
      }

      // Record batch audit
      db.prepare(`
        INSERT INTO import_batches
        (id, source_name, file_name, total_records, successful_records, skipped_records, error_summary, created_by)
        VALUES (?, 'UPVOLT_DELIVERY_PORTAL', ?, ?, ?, ?, ?, ?)
      `).run(
        batchId,
        input.fileName,
        input.rows.length,
        successfulCount,
        skippedCount,
        errors.length > 0 ? JSON.stringify(errors) : null,
        input.createdBy
      );

      // Audit Log
      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, 'Ops / Finance', 'FINANCE_STAFF', 'IMPORT_ORDERS_BATCH', 'IMPORT_BATCH', ?, ?)
      `).run(
        'aud-' + Date.now(),
        input.createdBy,
        batchId,
        JSON.stringify({ fileName: input.fileName, successful: successfulCount, skipped: skippedCount })
      );

      return {
        batchId,
        totalRecords: input.rows.length,
        successfulRecords: successfulCount,
        skippedRecords: skippedCount,
        errors
      };
    });
  }

  public static getImportBatches() {
    return db.prepare(`
      SELECT 
        b.id,
        b.source_name as sourceName,
        b.file_name as fileName,
        b.imported_at as importedAt,
        b.total_records as totalRecords,
        b.successful_records as successfulRecords,
        b.skipped_records as skippedRecords,
        b.error_summary as errorSummary,
        b.created_by as createdBy
      FROM import_batches b
      ORDER BY b.imported_at DESC
    `).all();
  }
}
