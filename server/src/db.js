import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DATA_DIR, UPLOAD_DIR } from "./util.js";

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const dbFile = path.join(DATA_DIR, "ekadmin.db");
export const db = new DatabaseSync(dbFile);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;");

export function all(sql, params = []) {
  return db.prepare(sql).all(...params).map((r) => ({ ...r }));
}
export function get(sql, params = []) {
  const r = db.prepare(sql).get(...params);
  return r ? { ...r } : null;
}
export function run(sql, params = []) {
  const r = db.prepare(sql).run(...params);
  return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
}
export function tx(fn) {
  db.exec("BEGIN");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  nickname TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  email TEXT DEFAULT '',
  level INTEGER DEFAULT 1,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT, image TEXT, link TEXT, sort INTEGER DEFAULT 1, enabled INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT, content TEXT, level TEXT DEFAULT 'info', is_top INTEGER DEFAULT 0, is_read INTEGER DEFAULT 0, create_time TEXT
);
CREATE TABLE IF NOT EXISTS shops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT, zhanghu TEXT UNIQUE, head_pic TEXT, tey INTEGER DEFAULT 1,
  status INTEGER DEFAULT 0, up_time TEXT, grade INTEGER DEFAULT 0,
  fish_shop TEXT DEFAULT 'L1', violation TEXT DEFAULT '[]', total_point_punish INTEGER DEFAULT 100,
  is_show INTEGER DEFAULT 1, sort INTEGER DEFAULT 0, remark TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT, pid INTEGER DEFAULT 0, name TEXT, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  goods_id TEXT UNIQUE NOT NULL, nick_id TEXT, title TEXT, description TEXT,
  pic_url TEXT, pics TEXT DEFAULT '[]', price REAL DEFAULT 0, max_price REAL DEFAULT 0,
  category_id INTEGER DEFAULT 0, category_name TEXT DEFAULT '',
  item_status INTEGER DEFAULT 1, is_show INTEGER DEFAULT 1, is_config_ship INTEGER DEFAULT 0,
  sellingxin INTEGER DEFAULT 0, exposure_num INTEGER DEFAULT 0, browse_count INTEGER DEFAULT 0,
  want_num INTEGER DEFAULT 0, add_time TEXT, update_time TEXT, recording_time TEXT,
  ship_config TEXT DEFAULT '{}', spec_name TEXT DEFAULT '', spec_name2 TEXT DEFAULT '',
  is_draft INTEGER DEFAULT 0, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS product_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, store_name TEXT, category_name TEXT,
  payload TEXT DEFAULT '{}', add_time TEXT, update_time TEXT
);
CREATE TABLE IF NOT EXISTS collect_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT, shop_id TEXT, goods_id TEXT,
  action TEXT, status TEXT, message TEXT, add_time TEXT
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nick_id TEXT, order_id TEXT UNIQUE NOT NULL,
  name TEXT, auction_pic_url TEXT, uid TEXT, buyer_id TEXT, uid_phone TEXT,
  user_full_name TEXT, user_address TEXT, money REAL DEFAULT 0, pay REAL DEFAULT 0,
  total_num INTEGER DEFAULT 1, order_status INTEGER DEFAULT 1,
  pay_time TEXT, create_time TEXT, send_time TEXT, beizu TEXT DEFAULT '',
  rate TEXT DEFAULT '', feedback TEXT DEFAULT '', sku_zhi TEXT DEFAULT '', goods_id TEXT,
  express_no TEXT DEFAULT '', express_company TEXT DEFAULT '', refund_money REAL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT, goods_id TEXT, nick_id TEXT,
  item_title TEXT, auction_pic_url TEXT, buyer TEXT, rating INTEGER DEFAULT 5,
  content TEXT, reply TEXT DEFAULT '', rate_time TEXT, has_reply INTEGER DEFAULT 0,
  has_append INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS card_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT, type_name TEXT, status INTEGER DEFAULT 1, remark TEXT DEFAULT '', add_time TEXT
);
CREATE TABLE IF NOT EXISTS card_cdks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, type_id INTEGER, type_name TEXT, title TEXT,
  cdk TEXT, batch_no TEXT, status INTEGER DEFAULT 0, used_order_id TEXT DEFAULT '',
  shop_zhanghu TEXT DEFAULT '', add_time TEXT, use_time TEXT, remark TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS storereplies (
  id INTEGER PRIMARY KEY AUTOINCREMENT, keyword TEXT, keywords TEXT DEFAULT '[]', match_type TEXT DEFAULT 'fuzzy',
  reply_type TEXT DEFAULT 'text', reply_content TEXT, reply_image TEXT DEFAULT '',
  trigger_rule TEXT DEFAULT 'keyword', scope TEXT DEFAULT 'all', product_ids TEXT DEFAULT '[]',
  status INTEGER DEFAULT 1, nick_id TEXT DEFAULT '', add_time TEXT, update_time TEXT
);
CREATE TABLE IF NOT EXISTS ai_reply_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, shop_zhanghu TEXT UNIQUE, enabled INTEGER DEFAULT 0,
  auto_reply INTEGER DEFAULT 0, style TEXT DEFAULT 'friendly', model TEXT DEFAULT 'default',
  max_len INTEGER DEFAULT 100, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS ai_keywords (
  id INTEGER PRIMARY KEY AUTOINCREMENT, keyword TEXT, reply TEXT, shop_zhanghu TEXT DEFAULT '', add_time TEXT
);
CREATE TABLE IF NOT EXISTS message_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, type TEXT DEFAULT 'text', content TEXT,
  is_show INTEGER DEFAULT 1, add_time TEXT, update_time TEXT
);
CREATE TABLE IF NOT EXISTS blacklist (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, keyword TEXT, match_type TEXT DEFAULT 'exact',
  is_show INTEGER DEFAULT 1, remark TEXT DEFAULT '', add_time TEXT
);
CREATE TABLE IF NOT EXISTS operation_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, content TEXT, type TEXT DEFAULT 'info', operator TEXT DEFAULT 'system', add_time TEXT
);
CREATE TABLE IF NOT EXISTS notify_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT, k TEXT UNIQUE, name TEXT, descr TEXT, enabled INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS vip_benefits (
  id INTEGER PRIMARY KEY AUTOINCREMENT, function TEXT, free INTEGER DEFAULT 0, paid INTEGER DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS pay_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, amount REAL DEFAULT 0, type TEXT DEFAULT 'upgrade',
  status INTEGER DEFAULT 1, add_time TEXT, remark TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS file_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT, pid INTEGER DEFAULT 0, name TEXT, add_time TEXT
);
CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT, pid INTEGER DEFAULT 0, name TEXT, real_name TEXT,
  url TEXT, ext TEXT, size INTEGER DEFAULT 0, add_time TEXT
);
CREATE TABLE IF NOT EXISTS community_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, icon TEXT DEFAULT 'Grid', sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS community_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER DEFAULT 1, author TEXT, author_avatar TEXT DEFAULT '',
  title TEXT, content TEXT, images TEXT DEFAULT '[]', is_top INTEGER DEFAULT 0, is_public INTEGER DEFAULT 1,
  likes INTEGER DEFAULT 0, collects INTEGER DEFAULT 0, comments_count INTEGER DEFAULT 0, views INTEGER DEFAULT 0,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS community_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER, author TEXT, content TEXT, likes INTEGER DEFAULT 0, created_at TEXT
);
CREATE TABLE IF NOT EXISTS community_notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT, content TEXT, post_id INTEGER DEFAULT 0, is_read INTEGER DEFAULT 0, created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(item_status, is_config_ship);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_cdk_type ON card_cdks(type_id, status);
`;

db.exec(SCHEMA);

export function getSetting(key, fallback = null) {
  const r = get("SELECT value FROM settings WHERE key = ?", [key]);
  if (!r) return fallback;
  try {
    return JSON.parse(r.value);
  } catch {
    return r.value;
  }
}
export function setSetting(key, value) {
  run(
    "INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, typeof value === "string" ? value : JSON.stringify(value)]
  );
}
export function addLog(title, content, type = "info", operator = "admin") {
  run("INSERT INTO operation_logs(title, content, type, operator, add_time) VALUES(?,?,?,?,?)", [
    title,
    content,
    type,
    operator,
    new Date().toISOString().slice(0, 19).replace("T", " "),
  ]);
}
