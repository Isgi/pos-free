-- Daily summary, low-stock alerts and backups (tgcloud/schema.js → store).
ALTER TABLE store ADD COLUMN report_hour INTEGER DEFAULT 21;
ALTER TABLE store ADD COLUMN low_stock_at REAL NOT NULL DEFAULT 5;
ALTER TABLE store ADD COLUMN backup_enabled INTEGER NOT NULL DEFAULT 1;
