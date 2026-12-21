# EMS Backend — Inventory, Order & Invoice Management System

Node.js + Express + Prisma (PostgreSQL) backend for managing vendors, inventory, manufacturing, sales orders, invoices, and Shopify integration.

---

## Environment Setup

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/ems_db
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d

# Shopify webhook HMAC signing secret (required for webhook processing)
SHOPIFY_WEBHOOK_SECRET=your_shopify_webhook_signing_secret

# Shopify Admin API (required for inventory sync)
SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=your_shopify_admin_api_token
SHOPIFY_LOCATION_ID=your_shopify_location_id

# OWNER seed script (npm run seed:owner)
OWNER_NAME=Owner Name
OWNER_EMAIL=owner@example.com
OWNER_PASSWORD=at-least-8-chars
```

## Getting Started

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed:owner     # create the OWNER account from OWNER_* env vars
npm run start          # or: npm run dev (nodemon)
```

This project uses Prisma 7. Prisma reads the schema path and database URL from
`prisma.config.ts`; the schema is `src/prisma/schema.prisma`. The generated
client is written to `src/generated/prisma`, so regenerate it after installing
dependencies or changing the schema. The application connects to PostgreSQL
through Prisma's `@prisma/adapter-pg` adapter and the `DATABASE_URL` above.

---

## Roles & Authentication

All endpoints require a Bearer token (`Authorization: Bearer <jwt>`) unless marked as a Shopify webhook (which is verified by HMAC signature instead).

| Role | Access |
|---|---|
| `OWNER` | Full access — all writes, payments, cancellations, Shopify sync |
| `WORKER` | Read access, order/invoice/purchase creation, status updates |

### Auth

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Login with email/password, returns JWT |

### Users

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/users/workers` | OWNER | Create a worker account |

---

## Product Catalog

Products carry a classification (`UNRESOLVED` / `RAW_MATERIAL` / `FINISHED_GOOD`), an optional SKU, unit, and Shopify mapping fields (`shopifyProductId`, `shopifyVariantId`, `shopifyInventoryItemId`).

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/products` | OWNER | Create a product |
| `POST` | `/api/products/buying` | OWNER | Create a buying-type product |
| `PUT` | `/api/products/:id/selling` | OWNER | Configure a product for selling |
| `GET` | `/api/products` | Authenticated | List all products |
| `GET` | `/api/products/buying` | Authenticated | List buying products |
| `GET` | `/api/products/selling` | Authenticated | List selling products |
| `GET` | `/api/products/:id` | Authenticated | Get single product |
| `PUT` | `/api/products/:id` | OWNER | Update product |
| `DELETE` | `/api/products/:id` | OWNER | Delete product |

### Units

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/units` | Authenticated | Predefined units with labels — product writes must use a listed `value` |

---

## Vendor Management

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/vendors` | OWNER | Create vendor |
| `GET` | `/api/vendors` | Authenticated | List vendors |
| `GET` | `/api/vendors/:id` | Authenticated | Get vendor |
| `PUT` | `/api/vendors/:id` | OWNER | Update vendor |
| `DELETE` | `/api/vendors/:id` | OWNER | Delete vendor |

---

## Inventory Purchase (Vendor Purchases)

Records purchases from vendors. Each purchase atomically increases `BUYING` stock, updates vendor payables, and writes purchase history and movement records.

An optional `initialPayment` may be included at purchase time; OWNER permission is enforced when its mode is `PAID` or `PARTIAL`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/inventoryPurchases` | Authenticated (OWNER if initial payment) | Create purchase with line items |
| `GET` | `/api/inventoryPurchases` | Authenticated | List purchases with payments and outstanding balances |
| `GET` | `/api/inventoryPurchases/billing-summary` | Authenticated | Vendor-level totals, paid amounts, outstanding payables |
| `GET` | `/api/inventoryPurchases/:id` | Authenticated | Single purchase with items and payments |
| `POST` | `/api/inventoryPurchases/:id/payments` | OWNER | Record a vendor payment |

**Payment body:**
```json
{
  "amount": 5000,
  "paymentDate": "2026-11-01T00:00:00.000Z",
  "reference": "Bank transfer ref"
}
```

---

## Inventory & Stock Management

Stock is tracked in three disjoint buckets:

| Bucket | Meaning |
|---|---|
| `BUYING` | Procured stock, not yet in warehouse |
| `WAREHOUSE` | Physical stock for local/inventory-app sales |
| `SHOPIFY_LISTED` | Stock listed for sale on Shopify |

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/inventory/transfers/buying-to-warehouse` | OWNER | Move received stock from BUYING to WAREHOUSE |
| `POST` | `/api/inventory/adjustments` | OWNER | Manual stock adjustment (cannot go negative) |
| `GET` | `/api/inventory/movements?limit=25` | Authenticated | Recent movement history |

**Adjustment body:**
```json
{
  "productId": "uuid",
  "bucket": "WAREHOUSE",
  "quantityChange": -5,
  "reason": "Cycle count",
  "reference": "optional"
}
```

All stock changes — purchases, transfers, adjustments, manufacturing, orders, invoices, Shopify sync — are recorded as `InventoryMovement` rows with type, reason, and actor.

---

## Manufacturing

Records manufacturing runs: raw material consumption and finished goods output, with material costing (per-unit cost, rounded estimates, unresolved costs).

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/manufacturing/cost-summary` | Authenticated | Aggregated material cost metrics |
| `GET` | `/api/manufacturing/runs` | OWNER | List manufacturing runs |
| `GET` | `/api/manufacturing/runs/:id` | OWNER | Single run with materials and movements |
| `POST` | `/api/manufacturing/runs` | OWNER | Create a run (consumes raw stock, produces finished stock) |

---

## Order Management

Two independent channels with strictly separate stock:

| Channel | Deducts From | Restores To (on cancel) |
|---|---|---|
| Inventory App order | `WAREHOUSE` | `WAREHOUSE` |
| Shopify order webhook | `SHOPIFY_LISTED` | `SHOPIFY_LISTED` |

### Inventory App Orders

Order numbers auto-generate as `ORD-YYYY-XXXX`. Each item captures fabric cost, stitching cost, and computed profit. Payments track advance paid and remaining balance. Cancellation restores stock exactly once (double-cancel protection).

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/orders` | Authenticated | Create direct order (deducts WAREHOUSE stock) |
| `GET` | `/api/orders` | Authenticated | List orders — filters, customer search, pagination |
| `GET` | `/api/orders/:id` | Authenticated | Single order with items and payment history |
| `PATCH` | `/api/orders/:id/status` | Authenticated | Update status — processing, packing, dispatch (courier + tracking), delivery |
| `POST` | `/api/orders/:id/payments` | OWNER | Record a payment against the order |
| `POST` | `/api/orders/:id/cancel` | OWNER | Cancel order and restore stock |

**Create order body:**
```json
{
  "customerName": "Ahmed Ali",
  "customerPhone": "03001234567",
  "customerEmail": "ahmed@email.com",
  "shippingAddress": "House 5, Street 10",
  "city": "Lahore",
  "items": [
    {
      "productId": "uuid",
      "productName": "Lawn Shirt",
      "quantity": 2,
      "unitPrice": 1500,
      "fabricCost": 500,
      "stitchingCost": 300
    }
  ],
  "serviceCharges": 200,
  "discount": 100,
  "paidAmount": 3000,
  "paymentMethod": "Cash",
  "notes": "Optional notes"
}
```

### Shopify Orders (Webhooks)

Shopify order lifecycle events arrive at a single HMAC-verified endpoint and are processed by channel:

| Webhook topic | Destination | Action |
|---|---|---|
| `orders/create` | `POST /api/webhooks/shopify/orders` | Create order record, deduct SHOPIFY_LISTED stock |
| `orders/updated` | `POST /api/webhooks/shopify/orders` | Update order details |
| `orders/paid` | `POST /api/webhooks/shopify/orders` | Update financial status |
| `orders/fulfilled` | `POST /api/webhooks/shopify/orders` | Update fulfillment status |
| `orders/cancelled` | `POST /api/webhooks/shopify/orders` | Cancel order, restore SHOPIFY_LISTED stock |

Line items map to products by SKU, falling back to variant ID mapping. Deliveries are authenticated against the exact raw request bytes using `X-Shopify-Hmac-Sha256`, and duplicate deliveries are suppressed by `X-Shopify-Event-Id`.

---

## Invoice Management

Standalone sales invoices — separate from orders. Invoice numbers auto-generate, statuses are `PAID`, `PARTIAL`, `UNPAID`, `CANCELLED`. Creating an invoice deducts `WAREHOUSE` stock; cancellation restores it.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/invoices` | Authenticated | Create invoice with items (deducts WAREHOUSE stock) |
| `GET` | `/api/invoices` | Authenticated | List invoices — filters and pagination |
| `GET` | `/api/invoices/:id` | Authenticated | Single invoice with items |
| `PATCH` | `/api/invoices/:id/payment` | OWNER | Record a payment against the invoice |
| `POST` | `/api/invoices/:id/cancel` | OWNER | Cancel invoice and restock |

---

## Shopify Integration

### Inventory Sync

Syncs Shopify's reported available quantities into `SHOPIFY_LISTED` stock without touching warehouse stock. Preview paginates all variants and reports exact matches, missing SKUs, duplicates, and unmatched products without writing anything; apply updates listed stock, product names, and inventory-item mappings with exact movement deltas.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/shopify/sync/preview` | OWNER | Preview sync results (no writes) |
| `POST` | `/api/shopify/sync/apply` | OWNER | Apply sync to listed stock |
| `POST` | `/api/webhooks/shopify/inventory-levels` | Shopify webhook | `inventory_levels/update` — sets listed stock to Shopify's reported quantity |

### Webhook Registration (Shopify side)

Register these topics against the public HTTPS URL of this backend:

| Event | Destination path |
|---|---|
| `inventory_levels/update` | `/api/webhooks/shopify/inventory-levels` |
| `orders/create` | `/api/webhooks/shopify/orders` |
| `orders/updated` | `/api/webhooks/shopify/orders` |
| `orders/paid` | `/api/webhooks/shopify/orders` |
| `orders/fulfilled` | `/api/webhooks/shopify/orders` |
| `orders/cancelled` | `/api/webhooks/shopify/orders` |

Set `SHOPIFY_WEBHOOK_SECRET` to the app's webhook signing secret — without it the webhook endpoints return `503`. Each product that should receive Shopify events must have `shopifyInventoryItemId` set (via product API or catalog import).

### Catalog Import Script

`src/scripts/importShopifyCatalog.script.js` pulls the full Shopify catalog (paginated GraphQL) and imports products with handle, status, category, product type, vendor, variant IDs, and inventory-item mappings. Run it directly:

```bash
node src/scripts/importShopifyCatalog.script.js
```

---

## Dashboard

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/dashboard?from=...&to=...` | Authenticated | Aggregated stats (dates default to last 30 days) |

**Returns:**
- Current tracked stock per bucket and `overallTracked` (WAREHOUSE + SHOPIFY_LISTED)
- Purchase totals for the period and outstanding vendor payables
- Total Shopify orders, total Inventory App orders, unfulfilled order count
- Recent orders feed — customer name, order number, amount, channel, fulfillment status
- Recent inventory movement activity feed
- Daily movement summaries

---

## Database Setup

The Prisma CLI configuration is in `prisma.config.ts`. It provides the schema
path, `DATABASE_URL`, and seed command; the datasource URL is therefore not
declared in the Prisma schema. Run these commands from the project root:

```bash
npx prisma validate      # validate schema
npx prisma generate      # generate client
npx prisma migrate dev   # create and apply a migration during development
npx prisma migrate status
npx prisma migrate deploy
```

Migrations are additive — they create stock buckets, order/invoice tables, Shopify mapping columns, and movement type extensions without dropping existing data.

---

## Tests

```bash
npm test
```

Current suite: **171/171 passing**, covering auth and role middleware, product/unit validation, purchase creation with payments, stock transfers and adjustments, manufacturing costing, order creation/cancellation/restock and duplicate protection, invoice payments and cancellation restock, Shopify client and pagination behavior, sync preview/apply edge cases, and webhook HMAC + duplicate-event suppression.

Unit tests use simulated payloads; a live Shopify connection requires a reachable HTTPS endpoint with webhooks registered.
