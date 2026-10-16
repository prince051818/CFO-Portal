# UpVolt CFO Portal — Integration & Data Sync Guide

## 1. Integration Philosophy
UpVolt already operates a separate portal that manages real-time warehouse inventory and tracks delivered customer orders. **The CFO Portal does not replace or duplicate stock catalog management.** 

Instead, the CFO Portal treats the existing portal as the **single source of truth for delivery facts and component cost values**.

Integration is supported through two pathways:
1. **Automated Batch CSV / Excel (.xlsx) Import**: Currently active and production-ready.
2. **Authorized REST API Webhook / Polling Sync**: Ready for future automated direct connection.

---

## 2. Batch Import Specification (CSV / Excel)

### Required & Supported Columns

| Column Header | Format | Required? | Description |
|---|---|---|---|
| `Order ID` (or `external_order_id`) | Text (e.g. `UPV-ORD-8812`) | **YES** | Unique external ID used as the **Idempotency Key**. |
| `Order Date` (or `order_date`) | YYYY-MM-DD | **YES** | Transaction date of order placement. |
| `Customer Name` | Text | Optional | Name of student, college lab, or customer. |
| `Delivery Status` | Enum: `DELIVERED`, `RETURNED`, `CANCELLED` | **YES** | Only `DELIVERED` orders are recognized as completed sales. |
| `Payment Status` | Enum: `PAID`, `UNPAID`, `PARTIAL` | Optional | Determines whether the order enters cash receipts or accounts receivable. |
| `Gross Sales` | Number / Currency (e.g. `4200.00` or `₹4,200`) | **YES** | Line item sales total before discounts. |
| `Discount` | Number / Currency | Optional | Promotional coupons or student discounts. |
| `Tax` (or `GST`) | Number / Currency | Optional | GST collected on the order. |
| `Net Sales` | Number / Currency | Optional | Auto-calculated as Gross Sales - Discount if omitted. |
| `Cost of Goods Sold` (or `Component Cost`) | Number / Currency | **YES** | Verified purchase cost of components physically delivered. |

### Sample Import CSV
```csv
Order ID,Order Date,Customer Name,Delivery Status,Payment Status,Gross Sales,Discount,Tax,Net Sales,Cost of Goods Sold
UPV-ORD-9001,2026-10-14,Rohan Das (IIT Bombay Robotics),DELIVERED,PAID,4200.00,200.00,610.17,4000.00,2100.00
UPV-ORD-9002,2026-10-15,Swati Nair (MIT Manipal IoT Club),DELIVERED,PAID,1850.00,0.00,282.20,1850.00,950.00
UPV-ORD-9003,2026-10-16,Varun Gupta (SRM Chennai),DELIVERED,UNPAID,3500.00,100.00,518.64,3400.00,1800.00
```

---

## 3. Idempotency & Conflict Resolution
- **Primary Rule**: No order is ever counted twice.
- When an import file is uploaded, the portal checks each `external_order_id` against the `sales_orders` table.
- If a match is detected:
  - The row is flagged as a conflict.
  - The UI highlights the duplicate order and its original import date.
  - The row is safely skipped during the commit phase to preserve ledger integrity.

---

## 4. REST API Endpoint for Direct Synchronization
When UpVolt's IT team enables direct API access, configure the following endpoint:

```http
POST /api/imports/commit
Content-Type: application/json
x-user-role: FINANCE_STAFF

{
  "fileName": "API_DIRECT_FEED",
  "rows": [
    {
      "externalOrderId": "UPV-ORD-9004",
      "orderDate": "2026-10-16",
      "customerName": "Kavya R (RVCE Bangalore)",
      "deliveryStatus": "DELIVERED",
      "paymentStatus": "PAID",
      "grossSalesPaise": 550000,
      "discountPaise": 50000,
      "netSalesPaise": 500000,
      "cogsPaise": 270000
    }
  ]
}
```

---

## 5. Integration Checklist for UpVolt Operations Team
Before declaring live external portal synchronization active in production, ensure the following:

- [ ] Export schedule: Configure daily or weekly automated CSV/XLSX export from the order fulfillment database.
- [ ] Cost accuracy: Verify that the `Cost of Goods Sold` column reflects the actual batch purchase price of components rather than sales retail prices.
- [ ] Return status: Ensure orders flagged as `RETURNED` have corresponding credit note records or return status markings.
- [ ] Secret credentials: Store API keys in `.env` (`UPVOLT_ORDERS_API_KEY`), never hardcode credentials into source files.
