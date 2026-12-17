import { table, integer, text, real, index, uniqueIndex } from 'sdk/db';

// Conventions (see AGENTS.md):
// - One bot = one store = one database, so there is no store_id column.
// - Times are unix seconds (INTEGER). Money is whole rupiah (INTEGER).
// - Booleans are INTEGER 0/1. Queries use raw `sql`, so values are not converted.
// - No foreign keys on this platform: integrity is enforced in tgcloud/lib/.

// A Telegram user who has opened the Mini App. id = Telegram user id.
export const users = table('users', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  username: text('username'),
  lang: text('lang'),
  createdAt: integer('created_at').notNull(),
});

// Exactly one row (id = 1): the store's profile.
export const store = table('store', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  address: text('address'),
  phone: text('phone'),
  currency: text('currency').notNull().default('IDR'),
  // Minutes from UTC. WIB = 420, WITA = 480, WIT = 540 (Indonesia has no DST).
  tzOffset: integer('tz_offset').notNull().default(420),
  logo: text('logo'), // small data URL, resized in the browser
  receiptFooter: text('receipt_footer'),
  // Daily summary + backup to the owner's chat at this local hour (0–23); null = off.
  reportHour: integer('report_hour').default(21),
  // Tell the owner when a product's stock drops to this or below; 0 = off.
  lowStockAt: real('low_stock_at').notNull().default(5),
  backupEnabled: integer('backup_enabled').notNull().default(1),
  // 0 = the store does not count stock at all: nothing is "sold out", sales never touch stock.
  // Each product keeps its own Track-stock choice, which applies again when this is switched on.
  stockEnabled: integer('stock_enabled').notNull().default(1),
  createdAt: integer('created_at').notNull(),
});

// Who may use the store, and with which role: owner | admin | cashier.
export const members = table('members', {
  userId: integer('user_id').primaryKey(),
  role: text('role').notNull(),
  status: text('status').notNull().default('active'), // active | inactive
  invitedBy: integer('invited_by'),
  createdAt: integer('created_at').notNull(),
});

// Single-use staff invite links.
export const invites = table('invites', {
  token: text('token').primaryKey(),
  role: text('role').notNull(),
  createdBy: integer('created_by').notNull(),
  expiresAt: integer('expires_at').notNull(),
  usedBy: integer('used_by'),
  usedAt: integer('used_at'),
  createdAt: integer('created_at').notNull(),
});

export const categories = table('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  sort: integer('sort').notNull().default(0),
  isActive: integer('is_active').notNull().default(1),
  createdAt: integer('created_at').notNull(),
});

export const products = table('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('category_id'),
  name: text('name').notNull(),
  sku: text('sku'),
  barcode: text('barcode'),
  price: integer('price').notNull(),
  costPrice: integer('cost_price').notNull().default(0),
  unit: text('unit').notNull().default('pcs'),
  image: text('image'), // small data URL, resized in the browser
  // Bumped only when the photo changes, so the Mini App's image cache survives stock updates.
  imageVersion: integer('image_version').notNull().default(0),
  trackStock: integer('track_stock').notNull().default(1),
  stock: real('stock').notNull().default(0),
  isActive: integer('is_active').notNull().default(1), // soft delete
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (t) => ({
  categoryIdx: index('idx_products_category').on(t.categoryId),
  barcodeIdx: index('idx_products_barcode').on(t.barcode),
}));

// Every stock change, so stock can always be explained.
// type: sale | purchase | adjustment | return
export const stockMovements = table('stock_movements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id').notNull(),
  type: text('type').notNull(),
  quantity: real('quantity').notNull(), // signed: negative = stock out
  referenceType: text('reference_type'),
  referenceId: integer('reference_id'),
  userId: integer('user_id'),
  note: text('note'),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  productIdx: index('idx_movements_product').on(t.productId, t.createdAt),
  refIdx: index('idx_movements_ref').on(t.referenceType, t.referenceId),
}));

// status: pending (being written) | completed | failed
export const sales = table('sales', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  clientKey: text('client_key').notNull(), // idempotency key from the Mini App
  receiptNumber: text('receipt_number'),
  cashierId: integer('cashier_id').notNull(),
  subtotal: integer('subtotal').notNull(),
  discount: integer('discount').notNull().default(0),
  tax: integer('tax').notNull().default(0),
  total: integer('total').notNull(),
  paid: integer('paid').notNull(),
  change: integer('change_due').notNull().default(0),
  status: text('status').notNull(),
  note: text('note'),
  createdAt: integer('created_at').notNull(),
  completedAt: integer('completed_at'),
}, (t) => ({
  clientKeyIdx: uniqueIndex('uidx_sales_client_key').on(t.clientKey),
  createdIdx: index('idx_sales_created').on(t.createdAt),
  cashierIdx: index('idx_sales_cashier').on(t.cashierId, t.createdAt),
}));

export const saleItems = table('sale_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saleId: integer('sale_id').notNull(),
  productId: integer('product_id').notNull(),
  productName: text('product_name').notNull(), // snapshot at sale time
  quantity: real('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(), // snapshot at sale time
  subtotal: integer('subtotal').notNull(),
}, (t) => ({
  saleIdx: index('idx_sale_items_sale').on(t.saleId),
}));

// method: cash | transfer | qris
export const payments = table('payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saleId: integer('sale_id').notNull(),
  method: text('method').notNull(),
  amount: integer('amount').notNull(),
  referenceNumber: text('reference_number'),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  saleIdx: index('idx_payments_sale').on(t.saleId),
}));
