-- Store-wide switch for stock counting (tgcloud/schema.js → store.stockEnabled). Existing stores keep counting.
ALTER TABLE store ADD COLUMN stock_enabled INTEGER NOT NULL DEFAULT 1;
