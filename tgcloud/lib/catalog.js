import { sql } from 'sdk/db';
import { text, int, bool, image } from './validate.js';

// Photos are not included: the Mini App fetches them once via getProductImages
// and caches them by imageVersion.
// A product counts stock only when it asked for it AND the store counts stock at all.
// Everything that reads "does this product have stock?" uses this, never the raw column.
export const TRACKED = sql`(track_stock = 1 AND coalesce((SELECT stock_enabled FROM store WHERE id = 1), 1) = 1)`;

export const PRODUCT_COLUMNS = sql`
  id, category_id AS categoryId, name, sku, barcode, price, cost_price AS costPrice, unit,
  (image IS NOT NULL) AS hasImage, image_version AS imageVersion,
  ${TRACKED} AS trackStock, stock, updated_at AS updatedAt`;

export function parseProduct(input) {
  return {
    id: int(input, 'id', { min: 1 }),
    categoryId: int(input, 'categoryId', { min: 1 }),
    name: text(input, 'name', { required: true, max: 80 }),
    sku: text(input, 'sku', { max: 40 }),
    barcode: text(input, 'barcode', { max: 40 }),
    price: int(input, 'price', { required: true, min: 0, max: 1e12 }),
    costPrice: int(input, 'costPrice', { min: 0, max: 1e12 }) ?? 0,
    unit: text(input, 'unit', { max: 12 }) ?? 'pcs',
    // null = not sent: an update keeps the saved choice, a new product decides itself.
    trackStock: input.trackStock === undefined ? null : bool(input, 'trackStock'),
    image: image(input, 'image'),
    keepImage: input.image === undefined,
  };
}
