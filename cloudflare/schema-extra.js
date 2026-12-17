// Tables only the Cloudflare adapter needs (Telegram Serverless has its own kv store).
export const KV_TABLE = 'CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires_at INTEGER);';
