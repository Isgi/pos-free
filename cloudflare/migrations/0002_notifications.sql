-- Daily summary, low-stock alerts and backups (tgcloud/schema.js → store).
ALTER TABLE store ADD COLUMN report_hour INTEGER DEFAULT 21;
ALTER TABLE store ADD COLUMN low_stock_at REAL NOT NULL DEFAULT 5;
ALTER TABLE store ADD COLUMN backup_enabled INTEGER NOT NULL DEFAULT 1;
-- A store that existed before this migration never agreed to bot messages or a daily
-- data file in the owner's chat: switch all three off; the owner turns them on in the app.
UPDATE store SET report_hour = NULL, low_stock_at = 0, backup_enabled = 0;
