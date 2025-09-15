-- Raw materials
PRAGMA foreign_keys = ON;CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  unit TEXT NOT NULL,
  rate REAL NOT NULL
);

-- Finished products
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

-- Journal header with batch support
CREATE TABLE IF NOT EXISTS journals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  batch_number TEXT,
  product_name_snapshot TEXT,
  total_consumption REAL NOT NULL,
  labour_cost REAL NOT NULL DEFAULT 0,
  overhead_allocation REAL NOT NULL DEFAULT 0,
  wastage_percentage REAL NOT NULL DEFAULT 0,
  scrap_value REAL NOT NULL DEFAULT 0,
  produced_qty REAL NOT NULL,
  cost_per_unit REAL NOT NULL
);

-- Journal lines: consumption
CREATE TABLE IF NOT EXISTS journal_consumption (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journal_id INTEGER NOT NULL,
  material_id INTEGER NOT NULL,
  qty REAL NOT NULL,
  rate REAL NOT NULL,
  amount REAL NOT NULL,
  FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
  FOREIGN KEY (material_id) REFERENCES materials(id)
);

-- Journal lines: production
CREATE TABLE IF NOT EXISTS journal_production (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journal_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  qty REAL NOT NULL,
  FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Overhead categories
CREATE TABLE IF NOT EXISTS overhead_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

-- Overhead expenses
CREATE TABLE IF NOT EXISTS overhead_expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES overhead_categories(id)
);

-- Users for authentication
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT NOT NULL
);

-- Scrap inventory for reuse in production
CREATE TABLE IF NOT EXISTS scrap_inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_journal_id INTEGER NOT NULL,
  material_id INTEGER NOT NULL,
  qty REAL NOT NULL,
  unit TEXT NOT NULL,
  quality TEXT NOT NULL, -- 'A-grade', 'B-grade', 'recyclable', etc.
  created_at TEXT NOT NULL,
  FOREIGN KEY (source_journal_id) REFERENCES journals(id) ON DELETE CASCADE,
  FOREIGN KEY (material_id) REFERENCES materials(id)
);

-- Material usage tracking for analytics and suggestions
CREATE TABLE IF NOT EXISTS material_usage_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  total_used_qty REAL DEFAULT 0 CHECK (total_used_qty >= 0),
  total_used_value REAL DEFAULT 0 CHECK (total_used_value >= 0),
  last_used_date TEXT,
  usage_count INTEGER DEFAULT 0 CHECK (usage_count >= 0),
  FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE,
  UNIQUE (material_id)
);