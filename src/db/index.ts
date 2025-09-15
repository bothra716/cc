import * as SQLite from 'expo-sqlite';
import { schemaSql } from './schema';

let database: SQLite.SQLiteDatabase | null = null;
let schemaInitialized = false;
let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  // If we already have a database connection, return it
  if (database) {
    console.log('Returning existing database connection');
    return database;
  }
  
  // If we're already initializing, return the existing promise
  if (initializationPromise) {
    console.log('Database initialization already in progress, waiting for completion');
    return initializationPromise;
  }
  
  // Start initialization and store the promise
  console.log('Starting database initialization');
  initializationPromise = initializeDatabase();
  database = await initializationPromise;
  initializationPromise = null; // Clear the promise after completion
  console.log('Database initialization completed');
  return database;
}

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  console.log('Opening database connection');
  const db = await SQLite.openDatabaseAsync('costcalc.db');
  console.log('Database connection opened');
  
  if (!schemaInitialized) {
    console.log('Schema not initialized, initializing now');
    await ensureSchema(db);
    schemaInitialized = true;
    console.log('Schema initialization completed');
  } else {
    console.log('Schema already initialized, skipping');
  }
  
  return db;
}

async function ensureSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  const tables = [
    `-- Raw materials
CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  unit TEXT NOT NULL,
  rate REAL NOT NULL
)`,
    `-- Finished products
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
)`,
    `-- Journal header
CREATE TABLE IF NOT EXISTS journals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  total_consumption REAL NOT NULL,
  labour_cost REAL NOT NULL DEFAULT 0,
  overhead_allocation REAL NOT NULL DEFAULT 0,
  wastage_percentage REAL NOT NULL DEFAULT 0,
  scrap_value REAL NOT NULL DEFAULT 0,
  produced_qty REAL NOT NULL,
  cost_per_unit REAL NOT NULL
)`,
    `-- Journal lines: consumption
CREATE TABLE IF NOT EXISTS journal_consumption (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journal_id INTEGER NOT NULL,
  material_id INTEGER NOT NULL,
  qty REAL NOT NULL,
  rate REAL NOT NULL,
  amount REAL NOT NULL,
  FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
  FOREIGN KEY (material_id) REFERENCES materials(id)
)`,
    `-- Journal lines: production
CREATE TABLE IF NOT EXISTS journal_production (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journal_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  qty REAL NOT NULL,
  FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
)`,
    `-- Overhead categories
CREATE TABLE IF NOT EXISTS overhead_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
)`,
    `-- Overhead expenses
CREATE TABLE IF NOT EXISTS overhead_expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES overhead_categories(id)
)`,
    `-- Users for authentication
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT NOT NULL
)`,
    `-- Scrap inventory for reuse in production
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
)`,
    `-- Material usage tracking for analytics and suggestions
CREATE TABLE IF NOT EXISTS material_usage_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  total_used_qty REAL DEFAULT 0 CHECK (total_used_qty >= 0),
  total_used_value REAL DEFAULT 0 CHECK (total_used_value >= 0),
  last_used_date TEXT,
  usage_count INTEGER DEFAULT 0 CHECK (usage_count >= 0),
  FOREIGN KEY (material_id) REFERENCES materials(id),
  UNIQUE (material_id)
)`,
    `-- Material movements for tracking IN/OUT
CREATE TABLE IF NOT EXISTS material_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('IN', 'OUT')),
  quantity REAL NOT NULL CHECK (quantity > 0),
  rate REAL NOT NULL CHECK (rate >= 0),
  amount REAL NOT NULL CHECK (amount >= 0),
  reference TEXT NOT NULL,
  vendor_name TEXT,
  date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  vendor_id INTEGER,
  FOREIGN KEY (material_id) REFERENCES materials(id)
)`,
    `-- Units for materials
CREATE TABLE IF NOT EXISTS units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  symbol TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('WEIGHT', 'LENGTH', 'VOLUME', 'AREA', 'COUNT', 'TIME', 'OTHER')),
  base_unit TEXT,
  conversion_factor REAL,
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,
    `-- Job works for tracking outsourced work
CREATE TABLE IF NOT EXISTS job_works (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('IN', 'OUT')),
  job_number TEXT NOT NULL UNIQUE,
  vendor_name TEXT,
  vendor_id INTEGER,
  description TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  rate REAL NOT NULL CHECK (rate >= 0),
  amount REAL NOT NULL CHECK (amount >= 0),
  delivery_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,
    `-- Job work materials for tracking materials in job works
CREATE TABLE IF NOT EXISTS job_work_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_work_id INTEGER NOT NULL,
  material_id INTEGER NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  rate REAL NOT NULL CHECK (rate >= 0),
  amount REAL NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL CHECK (status IN ('SENT', 'RECEIVED', 'FINISHED_PRODUCT')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (job_work_id) REFERENCES job_works(id) ON DELETE CASCADE,
  FOREIGN KEY (material_id) REFERENCES materials(id)
)`,
    `-- Vendors/Customers for tracking business partners
CREATE TABLE IF NOT EXISTS vendors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('VENDOR', 'CUSTOMER', 'BOTH')),
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  gst_number TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`
  ];

  for (const table of tables) {
    try {
      await db.execAsync(table);
    } catch (e) {
      // Ignore errors if table already exists or other issues
      console.warn('Error in table creation:', e);
    }
  }

  // Schema migrations for existing tables
  try {
    // Check if additional cost columns exist in journals table
    const columnInfo = await db.getAllAsync<any>('PRAGMA table_info(journals)');
    const hasLabourCost = columnInfo.some((col: any) => col.name === 'labour_cost');
    const hasOverheadAllocation = columnInfo.some((col: any) => col.name === 'overhead_allocation');
    const hasWastagePercentage = columnInfo.some((col: any) => col.name === 'wastage_percentage');
    const hasScrapValue = columnInfo.some((col: any) => col.name === 'scrap_value');

    // Add missing columns to journals table
    if (!hasLabourCost) {
      try {
        await db.execAsync('ALTER TABLE journals ADD COLUMN labour_cost REAL NOT NULL DEFAULT 0');
        console.log('Added labour_cost column to journals table');
      } catch (e) {
        console.warn('Error adding labour_cost column:', e);
      }
    }

    if (!hasOverheadAllocation) {
      try {
        await db.execAsync('ALTER TABLE journals ADD COLUMN overhead_allocation REAL NOT NULL DEFAULT 0');
        console.log('Added overhead_allocation column to journals table');
      } catch (e) {
        console.warn('Error adding overhead_allocation column:', e);
      }
    }

    if (!hasWastagePercentage) {
      try {
        await db.execAsync('ALTER TABLE journals ADD COLUMN wastage_percentage REAL NOT NULL DEFAULT 0');
        console.log('Added wastage_percentage column to journals table');
      } catch (e) {
        console.warn('Error adding wastage_percentage column:', e);
      }
    }

    if (!hasScrapValue) {
      try {
        await db.execAsync('ALTER TABLE journals ADD COLUMN scrap_value REAL NOT NULL DEFAULT 0');
        console.log('Added scrap_value column to journals table');
      } catch (e) {
        console.warn('Error adding scrap_value column:', e);
      }
    }

    // Check if batch and snapshot columns exist in journals table
    const journalColumns = await db.getAllAsync<any>('PRAGMA table_info(journals)');
    const hasBatchNumber = journalColumns.some((col: any) => col.name === 'batch_number');
    const hasProductNameSnapshot = journalColumns.some((col: any) => col.name === 'product_name_snapshot');

    if (!hasBatchNumber) {
      try {
        await db.execAsync('ALTER TABLE journals ADD COLUMN batch_number TEXT');
        console.log('Added batch_number column to journals table');
      } catch (e) {
        console.warn('Error adding batch_number column:', e);
      }
    }

    if (!hasProductNameSnapshot) {
      try {
        await db.execAsync('ALTER TABLE journals ADD COLUMN product_name_snapshot TEXT');
        console.log('Added product_name_snapshot column to journals table');
      } catch (e) {
        console.warn('Error adding product_name_snapshot column:', e);
      }
    }

    // Check if vendor_id column exists in job_works table
    const jobWorksColumns = await db.getAllAsync<any>('PRAGMA table_info(job_works)');
    const hasJobWorksVendorId = jobWorksColumns.some((col: any) => col.name === 'vendor_id');

    if (!hasJobWorksVendorId) {
      try {
        await db.execAsync('ALTER TABLE job_works ADD COLUMN vendor_id INTEGER');
        console.log('Added vendor_id column to job_works table');
      } catch (e) {
        console.warn('Error adding vendor_id column to job_works:', e);
      }
    }

    // Check if vendor_id column exists in material_movements table
    const materialMovementsColumns = await db.getAllAsync<any>('PRAGMA table_info(material_movements)');
    const hasMaterialVendorId = materialMovementsColumns.some((col: any) => col.name === 'vendor_id');

    if (!hasMaterialVendorId) {
      try {
        await db.execAsync('ALTER TABLE material_movements ADD COLUMN vendor_id INTEGER');
        console.log('Added vendor_id column to material_movements table');
      } catch (e) {
        console.warn('Error adding vendor_id column to material_movements:', e);
      }
    }

    // Migrate existing vendor_name data to vendors table and update references
    await migrateVendors(db);

  } catch (e) {
    console.warn('Error during schema migration:', e);
  }
}

async function migrateVendors(db: SQLite.SQLiteDatabase): Promise<void> {
  try {
    // Migrate existing vendor_name data in job_works to vendors table
    const existingJobWorks = await db.getAllAsync<{id: number, vendor_name: string, type: string}>(
      'SELECT id, vendor_name, type FROM job_works WHERE vendor_name IS NOT NULL'
    );
    
    for (const jobWork of existingJobWorks) {
      try {
        // Determine vendor type based on job work type
        const vendorType = jobWork.type === 'OUT' ? 'VENDOR' : 'CUSTOMER';
        
        // Check if vendor already exists
        let vendor = await db.getFirstAsync<{id: number}>(
          'SELECT id FROM vendors WHERE name = ? AND (type = ? OR type = "BOTH")',
          jobWork.vendor_name, vendorType
        );
        
        if (!vendor) {
          // Create new vendor
          const result = await db.runAsync(
            'INSERT INTO vendors (name, type, is_active, created_at) VALUES (?, ?, 1, ?)',
            jobWork.vendor_name, vendorType, new Date().toISOString()
          );
          vendor = { id: result.lastInsertRowId as number };
        }
        
        // Update job work with vendor_id
        await db.runAsync(
          'UPDATE job_works SET vendor_id = ? WHERE id = ?',
          vendor.id, jobWork.id
        );
      } catch (error) {
        console.warn(`Failed to migrate vendor for job work ${jobWork.id}:`, error);
      }
    }
    
    console.log('Migrated job_works vendor data successfully');

    // Migrate existing vendor_name data in material_movements to vendors table
    const existingMovements = await db.getAllAsync<{id: number, vendor_name: string}>(
      'SELECT id, vendor_name FROM material_movements WHERE vendor_name IS NOT NULL'
    );
    
    for (const movement of existingMovements) {
      try {
        // Material movements with vendor_name are typically IN (purchases)
        const vendorType = 'VENDOR';
        
        // Check if vendor already exists
        let vendor = await db.getFirstAsync<{id: number}>(
          'SELECT id FROM vendors WHERE name = ? AND (type = ? OR type = "BOTH")',
          movement.vendor_name, vendorType
        );
        
        if (!vendor) {
          // Create new vendor
          const result = await db.runAsync(
            'INSERT INTO vendors (name, type, is_active, created_at) VALUES (?, ?, 1, ?)',
            movement.vendor_name, vendorType, new Date().toISOString()
          );
          vendor = { id: result.lastInsertRowId as number };
        }
        
        // Update material movement with vendor_id
        await db.runAsync(
          'UPDATE material_movements SET vendor_id = ? WHERE id = ?',
          vendor.id, movement.id
        );
      } catch (error) {
        console.warn(`Failed to migrate vendor for material movement ${movement.id}:`, error);
      }
    }
    
    console.log('Migrated material_movements vendor data successfully');
  } catch (e) {
    console.warn('Error during vendor migration:', e);
  }
}

export type Material = { id?: number; name: string; unit: string; rate: number };
export type Product = { id?: number; name: string };
export type Vendor = {
  id?: number;
  name: string;
  type: 'VENDOR' | 'CUSTOMER' | 'BOTH';
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  is_active: boolean;
  created_at?: string;
};
export type Journal = {
  id?: number;
  created_at?: string;
  batch_number?: string;
  product_name_snapshot?: string;
  total_consumption: number;
  labour_cost?: number;
  overhead_allocation?: number;
  wastage_percentage?: number;
  scrap_value?: number;
  produced_qty: number;
  cost_per_unit: number;
};

export async function upsertMaterial(material: Material): Promise<number> {
  const db = await openDatabase();
  if (material.id) {
    await db.runAsync('UPDATE materials SET name=?, unit=?, rate=? WHERE id=?', material.name, material.unit, material.rate, material.id);
    return material.id;
  }
  const result = await db.runAsync('INSERT INTO materials (name, unit, rate) VALUES (?, ?, ?)', material.name, material.unit, material.rate);
  return result.lastInsertRowId as number;
}

export async function listMaterials(): Promise<Material[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<Material>('SELECT * FROM materials ORDER BY name');
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.error('Error in listMaterials:', error);
    return [];
  }
}

export async function deleteMaterial(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM materials WHERE id=?', id);
}

export async function upsertProduct(product: Product): Promise<number> {
  const db = await openDatabase();
  if (product.id) {
    await db.runAsync('UPDATE products SET name=? WHERE id=?', product.name, product.id);
    return product.id;
  }
  const result = await db.runAsync('INSERT INTO products (name) VALUES (?)', product.name);
  return result.lastInsertRowId as number;
}

export async function listProducts(): Promise<Product[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<Product>('SELECT * FROM products ORDER BY name');
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.error('Error in listProducts:', error);
    return [];
  }
}

export async function deleteProduct(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM products WHERE id=?', id);
}

// Vendor functions
export async function upsertVendor(vendor: Vendor): Promise<number> {
  const db = await openDatabase();
  if (vendor.id) {
    await db.runAsync(
      'UPDATE vendors SET name=?, type=?, contact_person=?, phone=?, email=?, address=?, gst_number=?, is_active=? WHERE id=?',
      vendor.name, vendor.type, vendor.contact_person || null, vendor.phone || null,
      vendor.email || null, vendor.address || null, vendor.gst_number || null,
      vendor.is_active ? 1 : 0, vendor.id
    );
    return vendor.id;
  }
  const result = await db.runAsync(
    'INSERT INTO vendors (name, type, contact_person, phone, email, address, gst_number, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    vendor.name, vendor.type, vendor.contact_person || null, vendor.phone || null,
    vendor.email || null, vendor.address || null, vendor.gst_number || null,
    vendor.is_active ? 1 : 0, new Date().toISOString()
  );
  return result.lastInsertRowId as number;
}

export async function listVendors(type?: 'VENDOR' | 'CUSTOMER' | 'BOTH'): Promise<Vendor[]> {
  const db = await openDatabase();
  try {
    let query = 'SELECT * FROM vendors WHERE is_active = 1';
    const params: any[] = [];
    
    if (type) {
      query += ' AND (type = ? OR type = "BOTH")';
      params.push(type);
    }
    
    query += ' ORDER BY name';
    
    const rows = await db.getAllAsync<{
      id?: number;
      name: string;
      type: 'VENDOR' | 'CUSTOMER' | 'BOTH';
      contact_person?: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
      is_active: number;
      created_at?: string;
    }>(query, ...params);
    
    return rows.map(row => ({ ...row, is_active: row.is_active === 1 }));
  } catch (error) {
    console.error('Error in listVendors:', error);
    return [];
  }
}

export async function searchVendors(searchTerm: string, type?: 'VENDOR' | 'CUSTOMER' | 'BOTH'): Promise<Vendor[]> {
  const db = await openDatabase();
  try {
    let query = 'SELECT * FROM vendors WHERE is_active = 1 AND name LIKE ?';
    const params: any[] = [`%${searchTerm}%`];
    
    if (type) {
      query += ' AND (type = ? OR type = "BOTH")';
      params.push(type);
    }
    
    query += ' ORDER BY name LIMIT 10';
    
    const rows = await db.getAllAsync<{
      id?: number;
      name: string;
      type: 'VENDOR' | 'CUSTOMER' | 'BOTH';
      contact_person?: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
      is_active: number;
      created_at?: string;
    }>(query, ...params);
    
    return rows.map(row => ({ ...row, is_active: row.is_active === 1 }));
  } catch (error) {
    console.error('Error in searchVendors:', error);
    return [];
  }
}

export async function deleteVendor(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('UPDATE vendors SET is_active = 0 WHERE id=?', id);
}

export async function getVendorById(id: number): Promise<Vendor | null> {
  const db = await openDatabase();
  try {
    const row = await db.getFirstAsync<{
      id?: number;
      name: string;
      type: 'VENDOR' | 'CUSTOMER' | 'BOTH';
      contact_person?: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
      is_active: number;
      created_at?: string;
    }>('SELECT * FROM vendors WHERE id = ?', id);
    
    return row ? { ...row, is_active: row.is_active === 1 } : null;
  } catch (error) {
    console.error('Error in getVendorById:', error);
    return null;
  }
}

export async function resolveOrCreateVendor(vendorName: string, vendorType: 'VENDOR' | 'CUSTOMER' | 'BOTH' = 'VENDOR'): Promise<Vendor> {
  try {
    // First try to find existing vendor (case-insensitive)
    const existingVendors = await searchVendors(vendorName.trim(), vendorType);
    
    // Check for exact match first
    const exactMatch = existingVendors.find(v => 
      v.name.toLowerCase() === vendorName.trim().toLowerCase()
    );
    
    if (exactMatch) {
      console.log('✅ Found existing vendor:', exactMatch);
      return exactMatch;
    }
    
    // Create new vendor
    console.log('🆕 Creating new vendor:', { vendorName, vendorType });
    const newVendorId = await upsertVendor({
      name: vendorName.trim(),
      type: vendorType,
      is_active: true
    });
    
    // Get the newly created vendor
    const newVendor = await getVendorById(newVendorId);
    if (!newVendor) {
      throw new Error('Failed to retrieve newly created vendor');
    }
    
    console.log('✅ Created new vendor:', newVendor);
    return newVendor;
  } catch (error) {
    console.error('Error resolving/creating vendor:', error);
    throw new Error(`Failed to resolve or create vendor "${vendorName}": ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export type ConsumptionLine = { material_id: number; qty: number; rate: number; amount: number };
export type ProductionLine = { product_id: number; qty: number };



export async function listJournals(): Promise<Journal[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<Journal>('SELECT * FROM journals ORDER BY datetime(created_at) DESC');
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.error('Error in listJournals:', error);
    return [];
  }
}

export async function getJournalDetail(journalId: number): Promise<{
  journal: Journal;
  consumption: (ConsumptionLine & { name: string; unit: string })[];
  production: (ProductionLine & { name: string })[];
}> {
  const db = await openDatabase();
  const journal = await db.getFirstAsync<Journal>('SELECT * FROM journals WHERE id=?', journalId);
  const consumption = await db.getAllAsync<(ConsumptionLine & { name: string; unit: string })>(
    `SELECT jc.material_id, m.name, m.unit, jc.qty, jc.rate, jc.amount
     FROM journal_consumption jc
     JOIN materials m ON m.id = jc.material_id
     WHERE jc.journal_id = ?`,
    journalId
  );
  const production = await db.getAllAsync<(ProductionLine & { name: string })>(
    `SELECT jp.product_id, p.name, jp.qty
     FROM journal_production jp
     JOIN products p ON p.id = jp.product_id
     WHERE jp.journal_id = ?`,
    journalId
  );
  return { journal: journal!, consumption, production };
}

export async function listJournalsByProduct(productId: number): Promise<Journal[]> {
  const db = await openDatabase();
  const rows = await db.getAllAsync<Journal>(
    `SELECT j.*
     FROM journals j
     JOIN journal_production jp ON jp.journal_id = j.id
     WHERE jp.product_id = ?
     ORDER BY datetime(j.created_at) DESC`,
    productId
  );
  return rows;
}

export async function getLatestJournalDetailForProduct(productId: number): Promise<{
  journal: Journal;
  consumption: (ConsumptionLine & { name: string; unit: string })[];
} | null> {
  const db = await openDatabase();
  const latest = await db.getFirstAsync<Journal>(
    `SELECT j.*
     FROM journals j
     JOIN journal_production jp ON jp.journal_id = j.id
     WHERE jp.product_id = ?
     ORDER BY datetime(j.created_at) DESC
     LIMIT 1`,
    productId
  );
  if (!latest) return null;
  const consumption = await db.getAllAsync<(ConsumptionLine & { name: string; unit: string })>(
    `SELECT jc.material_id, m.name, m.unit, jc.qty, jc.rate, jc.amount
     FROM journal_consumption jc
     JOIN materials m ON m.id = jc.material_id
     WHERE jc.journal_id = ?`,
    latest.id!
  );
  return { journal: latest, consumption };
}

// Overhead types
export type OverheadCategory = { id?: number; name: string };
export type OverheadExpense = { id?: number; category_id: number; description: string; amount: number; date: string };

// Overhead functions
export async function upsertOverheadCategory(category: OverheadCategory): Promise<number> {
  const db = await openDatabase();
  if (category.id) {
    await db.runAsync('UPDATE overhead_categories SET name=? WHERE id=?', category.name, category.id);
    return category.id;
  }
  const result = await db.runAsync('INSERT INTO overhead_categories (name) VALUES (?)', category.name);
  return result.lastInsertRowId as number;
}

export async function listOverheadCategories(): Promise<OverheadCategory[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<OverheadCategory>('SELECT * FROM overhead_categories ORDER BY name');
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.error('Error in listOverheadCategories:', error);
    return [];
  }
}

export async function deleteOverheadCategory(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM overhead_categories WHERE id=?', id);
}

export async function upsertOverheadExpense(expense: OverheadExpense): Promise<number> {
  const db = await openDatabase();
  if (expense.id) {
    await db.runAsync('UPDATE overhead_expenses SET category_id=?, description=?, amount=?, date=? WHERE id=?',
                     expense.category_id, expense.description, expense.amount, expense.date, expense.id);
    return expense.id;
  }
  const result = await db.runAsync('INSERT INTO overhead_expenses (category_id, description, amount, date) VALUES (?, ?, ?, ?)',
                                   expense.category_id, expense.description, expense.amount, expense.date);
  return result.lastInsertRowId as number;
}

export async function listOverheadExpenses(): Promise<(OverheadExpense & { category_name: string })[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<{ id?: number; category_id: number; description: string; amount: number; date: string; category_name: string }>(
      `SELECT oe.*, oc.name as category_name
       FROM overhead_expenses oe
       JOIN overhead_categories oc ON oe.category_id = oc.id
       ORDER BY datetime(oe.date) DESC`);
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.error('Error in listOverheadExpenses:', error);
    return [];
  }
}

export async function deleteOverheadExpense(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM overhead_expenses WHERE id=?', id);
}

export async function getTotalOverheadExpenses(startDate?: string, endDate?: string): Promise<number> {
  const db = await openDatabase();
  let query = 'SELECT SUM(amount) as total FROM overhead_expenses';
  const params: any[] = [];
  if (startDate && endDate) {
    query += ' WHERE date BETWEEN ? AND ?';
    params.push(startDate + ' 00:00:00', endDate + ' 23:59:59');
  }
  const result = await db.getFirstAsync<{ total: number }>(query, ...params);
  return result?.total || 0;
}

export async function getMonthlyOverheadExpenses(year?: number, month?: number): Promise<{
  total: number;
  byCategory: { category_name: string; total_amount: number; count: number }[];
  monthlyBreakdown: { month: string; total: number }[];
} | null> {
  try {
    const db = await openDatabase();

    // If no year/month provided, use current month
    const date = new Date();
    const currentYear = year || date.getFullYear();
    const currentMonth = month !== undefined ? month : date.getMonth();

    const startDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
    const endDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${new Date(currentYear, currentMonth + 1, 0).getDate()}`;

    const total = await getTotalOverheadExpenses(startDate, endDate + ' 23:59:59');

    if (total === 0) return { total: 0, byCategory: [], monthlyBreakdown: [] };

    // Get expenses by category for the month
    const byCategoryQuery = `
      SELECT oc.name as category_name, SUM(oe.amount) as total_amount, COUNT(oe.id) as count
      FROM overhead_expenses oe
      JOIN overhead_categories oc ON oe.category_id = oc.id
      WHERE oe.date BETWEEN ? AND ?
      GROUP BY oe.category_id, oc.name
      ORDER BY total_amount DESC
    `;

    const byCategoryResult = await db.getAllAsync<{
      category_name: string;
      total_amount: number;
      count: number;
    }>(byCategoryQuery, startDate + ' 00:00:00', endDate + ' 23:59:59');
    
    const byCategory = Array.isArray(byCategoryResult) ? byCategoryResult : [];

    // Get monthly totals for the last 6 months for trend
    const monthlyBreakdown: { month: string; total: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStart = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}-01`;
      const monthEnd = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}-${new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()}`;

      const monthTotal = await getTotalOverheadExpenses(monthStart, monthEnd + ' 23:59:59');
      monthlyBreakdown.push({
        month: monthDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short' }),
        total: monthTotal
      });
    }

    return { total, byCategory, monthlyBreakdown };
  } catch (error) {
    console.error('Error in getMonthlyOverheadExpenses:', error);
    return { total: 0, byCategory: [], monthlyBreakdown: [] };
  }
}

// User authentication
export type User = {
  id?: number;
  email: string;
  phone: string;
  password_hash: string;
  name: string;
  created_at: string;
};

export async function registerUser(email: string, phone: string, password: string, name: string): Promise<User> {
  const db = await openDatabase();
  const passwordHash = btoa(password); // Simple encoding, use proper hash in production
  const createdAt = new Date().toISOString();
  try {
    const result = await db.runAsync('INSERT INTO users (email, phone, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)',
                                     email, phone || '', passwordHash, name, createdAt);
    return { id: result.lastInsertRowId as number, email, phone: phone || '', password_hash: passwordHash, name, created_at: createdAt };
  } catch (e) {
    throw new Error('Registration failed: User may already exist');
  }
}

export async function loginUser(email: string, password: string): Promise<User | null> {
  const db = await openDatabase();
  const user = await db.getFirstAsync<User>('SELECT * FROM users WHERE email=?', email);
  if (user && user.password_hash === btoa(password)) {
    return user;
  }
  return null;
}

export async function getUserById(id: number): Promise<User | null> {
  const db = await openDatabase();
  return await db.getFirstAsync<User>('SELECT * FROM users WHERE id=?', id);
}

export async function updateUserProfile(id: number, name: string, phone: string): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('UPDATE users SET name=?, phone=? WHERE id=?', name, phone, id);
}

export async function deleteJournal(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM journals WHERE id=?', id);
  // Cascade delete should handle journal_consumption and journal_production tables
}

// Scrap inventory management
export type ScrapInventory = {
  id?: number;
  source_journal_id: number;
  material_id: number;
  qty: number;
  unit: string;
  quality: string; // 'A-grade', 'B-grade', 'recyclable', etc.
  created_at: string;
};

export async function addScrapToInventory(scrap: Omit<ScrapInventory, 'id' | 'created_at'>): Promise<number> {
  const db = await openDatabase();
  const result = await db.runAsync(
    'INSERT INTO scrap_inventory (source_journal_id, material_id, qty, unit, quality, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    scrap.source_journal_id,
    scrap.material_id,
    scrap.qty,
    scrap.unit,
    scrap.quality,
    new Date().toISOString()
  );
  return result.lastInsertRowId as number;
}

export async function listAvailableScrap(): Promise<(ScrapInventory & { material_name: string; material_unit: string })[]> {
  const db = await openDatabase();
  return await db.getAllAsync<ScrapInventory & { material_name: string; material_unit: string }>(`
    SELECT si.*, m.name as material_name, m.unit as material_unit
    FROM scrap_inventory si
    JOIN materials m ON si.material_id = m.id
    WHERE si.qty > 0
    ORDER BY si.created_at DESC, si.quality
  `);
}

export async function listScrapByMaterial(materialId: number): Promise<(ScrapInventory & { material_name: string; material_unit: string })[]> {
  const db = await openDatabase();
  return await db.getAllAsync<ScrapInventory & { material_name: string; material_unit: string }>(`
    SELECT si.*, m.name as material_name, m.unit as material_unit
    FROM scrap_inventory si
    JOIN materials m ON si.material_id = m.id
    WHERE si.material_id = ? AND si.qty > 0
    ORDER BY si.created_at DESC, si.quality
  `, materialId);
}

export async function updateScrapQuantity(scrapId: number, newQty: number): Promise<void> {
  const db = await openDatabase();
  if (newQty <= 0) {
    await db.runAsync('DELETE FROM scrap_inventory WHERE id=?', scrapId);
  } else {
    await db.runAsync('UPDATE scrap_inventory SET qty=? WHERE id=?', newQty, scrapId);
  }
}

export async function consumeScrap(scrapId: number, consumedQty: number): Promise<void> {
  const db = await openDatabase();
  // Get current quantity
  const current = await db.getFirstAsync<{ qty: number }>('SELECT qty FROM scrap_inventory WHERE id=?', scrapId);
  if (!current) throw new Error('Scrap not found');

  const remainingQty = current.qty - consumedQty;
  await updateScrapQuantity(scrapId, remainingQty);
}

export async function getScrapInventoryValue(): Promise<{ totalItems: number; totalValue: number; byMaterial: { material_name: string; qty: number; estimated_value: number }[] }> {
  const db = await openDatabase();
  const scrap = await db.getAllAsync<ScrapInventory & { material_name: string; rate: number }>(`
    SELECT si.*, m.name as material_name, m.rate
    FROM scrap_inventory si
    JOIN materials m ON si.material_id = m.id
    WHERE si.qty > 0
  `);

  const totalItems = scrap.length;
  const totalValue = scrap.reduce((sum, s) => sum + (s.qty * s.rate * 0.5), 0); // Assume 50% of original material value as scrap value

  const byMaterial = scrap.reduce((acc, s) => {
    const existing = acc.find(item => item.material_name === s.material_name);
    const estimatedValue = s.qty * s.rate * 0.5; // Simple estimation
    if (existing) {
      existing.qty += s.qty;
      existing.estimated_value += estimatedValue;
    } else {
      acc.push({
        material_name: s.material_name,
        qty: s.qty,
        estimated_value: estimatedValue
      });
    }
    return acc;
  }, [] as { material_name: string; qty: number; estimated_value: number }[]);

  return { totalItems, totalValue, byMaterial };
}

// Updated createJournal function with scrap output support
export async function createJournal(
  consumption: ConsumptionLine[],
  production: ProductionLine[],
  additionalCosts?: {
    labourCost?: number;
    overheadAllocation?: number;
    wastagePercentage?: number;
    scrapValue?: number;
  },
  scrapOutputs?: { material_id: number; qty: number; unit: string; quality: string }[]
): Promise<number> {
  try {
    const totalConsumption = consumption.reduce((sum, l) => sum + l.amount, 0);
    const totalProducedQty = production.reduce((sum, l) => sum + l.qty, 0);

    console.log('Journal creation data:', {
      totalConsumption,
      totalProducedQty,
      consumptionLines: consumption.length,
      productionLines: production.length,
      additionalCosts
    });

    // Validate inputs
    if (totalProducedQty <= 0) {
      throw new Error('Product quantity must be greater than 0');
    }

    if (isNaN(totalConsumption) || totalConsumption < 0) {
      throw new Error('Invalid total consumption amount');
    }

    // Apply additional cost calculations
    const labourCost = additionalCosts?.labourCost || 0;
    const overheadAllocation = additionalCosts?.overheadAllocation || 0;
    const wastagePercentage = additionalCosts?.wastagePercentage || 0;
    const scrapValue = additionalCosts?.scrapValue || 0;

    const wastageCost = totalConsumption * (wastagePercentage / 100);
    const totalCost = totalConsumption + labourCost + overheadAllocation + wastageCost - scrapValue;
    const costPerUnit = totalProducedQty > 0 ? totalCost / totalProducedQty : 0;

    console.log('Calculated values:', {
      totalConsumption,
      labourCost,
      overheadAllocation,
      wastageCost,
      totalCost,
      costPerUnit
    });

    const db = await openDatabase();
    await db.runAsync('BEGIN');
    try {
      // Generate batch number and product name snapshot
      const product = await db.getFirstAsync<Product>('SELECT * FROM products WHERE id=?', production[0].product_id);
      if (!product) throw new Error('Product not found');

      // Generate batch number
      const batchNumber = await generateBatchNumber(production[0].product_id);

      const header = await db.runAsync(
        'INSERT INTO journals (created_at, batch_number, product_name_snapshot, total_consumption, labour_cost, overhead_allocation, wastage_percentage, scrap_value, produced_qty, cost_per_unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        new Date().toISOString(),
        batchNumber,
        product.name,
        totalConsumption,
        labourCost,
        overheadAllocation,
        wastagePercentage,
        scrapValue,
        totalProducedQty,
        costPerUnit
      );
      const journalId = header.lastInsertRowId as number;

      console.log('Journal header inserted, ID:', journalId, 'Batch:', batchNumber);

      for (let i = 0; i < consumption.length; i++) {
        const line = consumption[i];
        console.log(`Inserting consumption line ${i}:`, line);
        await db.runAsync(
          'INSERT INTO journal_consumption (journal_id, material_id, qty, rate, amount) VALUES (?, ?, ?, ?, ?)',
          journalId,
          line.material_id,
          line.qty,
          line.rate,
          line.amount
        );
      }

      for (let i = 0; i < production.length; i++) {
        const line = production[i];
        console.log(`Inserting production line ${i}:`, line);
        await db.runAsync(
          'INSERT INTO journal_production (journal_id, product_id, qty) VALUES (?, ?, ?)',
          journalId,
          line.product_id,
          line.qty
        );
      }

      // Add scrap outputs to inventory
      if (scrapOutputs && scrapOutputs.length > 0) {
        for (const scrap of scrapOutputs) {
          await db.runAsync(
            'INSERT INTO scrap_inventory (source_journal_id, material_id, qty, unit, quality, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            journalId,
            scrap.material_id,
            scrap.qty,
            scrap.unit,
            scrap.quality,
            new Date().toISOString()
          );
        }
      }

      // Update material usage statistics
      for (const line of consumption) {
        await updateMaterialUsageStats(line.material_id, line.qty, line.rate);
      }

      await db.runAsync('COMMIT');
      console.log('Journal created successfully, ID:', journalId, 'Batch:', batchNumber);
      return journalId;
    } catch (innerError) {
      console.error('Database operation failed:', innerError);
      await db.runAsync('ROLLBACK').catch(rollbackError => {
        console.error('Rollback failed:', rollbackError);
      });
      throw innerError;
    }
  } catch (e) {
    console.error('createJournal failed:', e);
    throw e;
  }
}

// Batch management functions
export async function generateBatchNumber(productId: number): Promise<string> {
  const db = await openDatabase();

  // Get product name for batch number
  const product = await db.getFirstAsync<Product>('SELECT * FROM products WHERE id=?', productId);
  if (!product) throw new Error('Product not found');

  const productCode = product.name.toUpperCase().substring(0, 5).replace(/[^A-Z]/g, '').padEnd(3, '1');

  // Count existing batches for this product
  const journalColumns = await db.getAllAsync<any>('PRAGMA table_info(journals)');
  const hasBatchNumber = journalColumns.some((col: any) => col.name === 'batch_number');

  if (!hasBatchNumber) {
    // If batch number column doesn't exist yet, return first batch
    return `${productCode}-BATCH001`;
  }

  const batchCountResult = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) as count FROM journals j
     JOIN journal_production jp ON jp.journal_id = j.id
     WHERE jp.product_id = ?`,
    productId
  );

  const batchCount = (batchCountResult?.count || 0) + 1;
  return `${productCode}-BATCH${batchCount.toString().padStart(3, '0')}`;
}

// Material usage tracking functions
export type MaterialUsageStats = {
  id?: number;
  material_id: number;
  total_used_qty: number;
  total_used_value: number;
  last_used_date: string;
  usage_count: number;
};

export async function updateMaterialUsageStats(materialId: number, qty: number, rate: number): Promise<void> {
  const db = await openDatabase();
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

  // Check if material exists in usage stats
  const existing = await db.getFirstAsync<MaterialUsageStats>(
    'SELECT * FROM material_usage_stats WHERE material_id=?',
    materialId
  );

  if (existing) {
    // Update existing record
    await db.runAsync(
      `UPDATE material_usage_stats
       SET total_used_qty = total_used_qty + ?,
           total_used_value = total_used_value + ?,
           last_used_date = ?,
           usage_count = usage_count + 1
       WHERE material_id = ?`,
      qty, qty * rate, today, materialId
    );
  } else {
    // Create new record
    await db.runAsync(
      'INSERT INTO material_usage_stats (material_id, total_used_qty, total_used_value, last_used_date, usage_count) VALUES (?, ?, ?, ?, ?)',
      materialId, qty, qty * rate, today, 1
    );
  }
}

export async function getMaterialUsageStats(materialId: number): Promise<MaterialUsageStats | null> {
  const db = await openDatabase();
  return await db.getFirstAsync<MaterialUsageStats>(
    'SELECT * FROM material_usage_stats WHERE material_id=?',
    materialId
  );
}

export async function getAllMaterialUsageStats(): Promise<(MaterialUsageStats & { material_name: string; material_unit: string })[]> {
  const db = await openDatabase();
  return await db.getAllAsync<MaterialUsageStats & { material_name: string; material_unit: string }>(
    `SELECT mus.*, m.name as material_name, m.unit as material_unit
     FROM material_usage_stats mus
     JOIN materials m ON mus.material_id = m.id
     ORDER BY mus.usage_count DESC, mus.total_used_value DESC`
  );
}

// Batch-level editing functions
export async function updateJournalBatch(
  journalId: number,
  updates: {
    batch_number?: string;
    product_name_snapshot?: string;
    wastage_percentage?: number;
    scrap_value?: number;
    labour_cost?: number;
    overhead_allocation?: number;
  }
): Promise<void> {
  const db = await openDatabase();

  const updateFields = [];
  const values = [];

  // Build dynamic update query
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      updateFields.push(`${key} = ?`);
      values.push(value);
    }
  }

  if (updateFields.length === 0) return;

  values.push(journalId); // Add ID at the end for WHERE clause
  const query = `UPDATE journals SET ${updateFields.join(', ')} WHERE id = ?`;

  await db.runAsync(query, ...values);
}

// Enhanced material search with usage stats
export async function searchMaterialsWithStats(searchTerm: string, limit: number = 10): Promise<{
  materials: (Material & { usage_count: number; total_used_qty: number; total_used_value: number })[];
  exactMatch: boolean;
}> {
  const db = await openDatabase();

  if (!searchTerm.trim()) {
    // No search term - return most used materials, fallback to all materials if no usage stats
    const materials = await db.getAllAsync<Material & { usage_count: number; total_used_qty: number; total_used_value: number }>(
      `SELECT m.*, COALESCE(mus.usage_count, 0) as usage_count,
              COALESCE(mus.total_used_qty, 0) as total_used_qty,
              COALESCE(mus.total_used_value, 0) as total_used_value
       FROM materials m
       LEFT JOIN material_usage_stats mus ON mus.material_id = m.id
       ORDER BY mus.usage_count DESC, m.name ASC
       LIMIT ?`,
      limit
    );
    return { materials, exactMatch: false };
  }

  const searchPattern = `%${searchTerm.toLowerCase()}%`;

  // First try exact match (case insensitive)
  const exactMatch = await db.getFirstAsync<Material & { usage_count: number; total_used_qty: number; total_used_value: number }>(
    `SELECT m.*, COALESCE(mus.usage_count, 0) as usage_count,
            COALESCE(mus.total_used_qty, 0) as total_used_qty,
            COALESCE(mus.total_used_value, 0) as total_used_value
     FROM materials m
     LEFT JOIN material_usage_stats mus ON mus.material_id = m.id
     WHERE LOWER(m.name) = LOWER(?)
     LIMIT 1`,
    searchTerm.trim()
  );

  if (exactMatch) {
    // Return exact match with high priority
    const materials = [exactMatch];
    return { materials, exactMatch: true };
  }

  // No exact match - return fuzzy matches ordered by usage, fallback to alphabetical
  const materials = await db.getAllAsync<Material & { usage_count: number; total_used_qty: number; total_used_value: number }>(
    `SELECT m.*, COALESCE(mus.usage_count, 0) as usage_count,
            COALESCE(mus.total_used_qty, 0) as total_used_qty,
            COALESCE(mus.total_used_value, 0) as total_used_value
     FROM materials m
     LEFT JOIN material_usage_stats mus ON mus.material_id = m.id
     WHERE LOWER(m.name) LIKE ?
     ORDER BY 
       CASE WHEN mus.usage_count > 0 THEN 0 ELSE 1 END,
       mus.usage_count DESC, 
       m.name ASC
     LIMIT ?`,
    searchPattern, limit
  );

  return { materials, exactMatch: false };
}

// Logout function to clear user session data
export async function logoutUser(): Promise<void> {
  // For now, just reset any in-memory state
  // In a more complex app, you might clear stored tokens, etc.
  console.log('User logged out');
}

// Material Movement types and functions
export type MaterialMovement = {
  id?: number;
  material_id: number;
  type: 'IN' | 'OUT';
  quantity: number;
  rate: number;
  amount: number;
  reference: string;
  vendor_id?: number;
  vendor_name?: string; // Keep for backward compatibility during migration
  date: string;
  notes?: string;
  created_at?: string;
};

export async function upsertMaterialMovement(movement: MaterialMovement): Promise<number> {
  const db = await openDatabase();
  if (movement.id) {
    await db.runAsync(
      `UPDATE material_movements 
       SET material_id=?, type=?, quantity=?, rate=?, amount=?, reference=?, vendor_id=?, vendor_name=?, date=?, notes=? 
       WHERE id=?`,
      movement.material_id, movement.type, movement.quantity, movement.rate, movement.amount,
      movement.reference, movement.vendor_id || null, movement.vendor_name || null, movement.date, movement.notes || null, movement.id
    );
    return movement.id;
  }
  const result = await db.runAsync(
    `INSERT INTO material_movements 
     (material_id, type, quantity, rate, amount, reference, vendor_id, vendor_name, date, notes, created_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    movement.material_id, movement.type, movement.quantity, movement.rate, movement.amount,
    movement.reference, movement.vendor_id || null, movement.vendor_name || null, movement.date, movement.notes || null, new Date().toISOString()
  );
  return result.lastInsertRowId as number;
}

// Function to calculate closing stock for a material
export async function getMaterialStock(materialId: number): Promise<{ quantity: number; value: number }> {
  console.log(`getMaterialStock called for materialId: ${materialId}`);
  const db = await openDatabase();
  
  try {
    // Get all movements for this material ordered by date
    const movements = await db.getAllAsync<{
      type: 'IN' | 'OUT';
      quantity: number;
      rate: number;
    }>(
      `SELECT type, quantity, rate 
       FROM material_movements 
       WHERE material_id = ? 
       ORDER BY datetime(date) ASC`,
      materialId
    );
    
    console.log(`Found ${movements.length} movements for material ${materialId}`);
    console.log('Movements:', movements);
    
    // Calculate running balance
    let totalQuantity = 0;
    let totalValue = 0;
    
    for (const movement of movements) {
      console.log(`Processing movement: ${movement.type}, quantity: ${movement.quantity}, rate: ${movement.rate}`);
      if (movement.type === 'IN') {
        totalQuantity += movement.quantity;
        totalValue += movement.quantity * movement.rate;
        console.log(`IN movement - Quantity: ${totalQuantity}, Value: ${totalValue}`);
      } else {
        totalQuantity -= movement.quantity;
        // For OUT movements, we reduce the value proportionally
        if (totalQuantity >= 0 && totalQuantity + movement.quantity > 0) {
          const avgRate = totalValue / (totalQuantity + movement.quantity);
          totalValue -= movement.quantity * avgRate;
        } else {
          totalValue = 0;
        }
        console.log(`OUT movement - Quantity: ${totalQuantity}, Value: ${totalValue}`);
      }
    }
    
    console.log(`Final stock for material ${materialId}: Quantity=${totalQuantity}, Value=${totalValue}`);
    return { quantity: totalQuantity, value: totalValue };
  } catch (error) {
    console.error('Error calculating material stock:', error);
    return { quantity: 0, value: 0 };
  }
}

// Function to get all materials with their current stock
export async function listMaterialsWithStock(): Promise<(Material & { stock_quantity: number; stock_value: number })[]> {
  console.log('listMaterialsWithStock called');
  const db = await openDatabase();
  try {
    const materials = await db.getAllAsync<Material>('SELECT * FROM materials ORDER BY name');
    console.log(`Found ${materials.length} materials`);
    
    const materialsWithStock = await Promise.all(
      materials.map(async (material) => {
        console.log(`Calculating stock for material: ${material.name} (ID: ${material.id})`);
        const stock = await getMaterialStock(material.id!);
        console.log(`Stock for ${material.name}: quantity=${stock.quantity}, value=${stock.value}`);
        return {
          ...material,
          stock_quantity: stock.quantity,
          stock_value: stock.value
        };
      })
    );
    
    console.log('All materials with stock:', materialsWithStock);
    return materialsWithStock;
  } catch (error) {
    console.error('Error in listMaterialsWithStock:', error);
    return [];
  }
}

export async function listMaterialMovements(): Promise<(MaterialMovement & { material_name: string; material_unit: string; vendor_name_display?: string })[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<MaterialMovement & { material_name: string; material_unit: string; vendor_name_display?: string }>(
      `SELECT mm.*, m.name as material_name, m.unit as material_unit,
              COALESCE(v.name, mm.vendor_name) as vendor_name_display
       FROM material_movements mm
       JOIN materials m ON mm.material_id = m.id
       LEFT JOIN vendors v ON mm.vendor_id = v.id
       ORDER BY datetime(mm.date) DESC`
    );
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    console.error('Error in listMaterialMovements:', error);
    return [];
  }
}

export async function deleteMaterialMovement(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM material_movements WHERE id=?', id);
}

// Units types and functions
export type Unit = {
  id?: number;
  name: string;
  symbol: string;
  category: 'WEIGHT' | 'LENGTH' | 'VOLUME' | 'AREA' | 'COUNT' | 'TIME' | 'OTHER';
  base_unit?: string;
  conversion_factor?: number;
  description?: string;
  is_active: boolean;
  created_at?: string;
};

export async function upsertUnit(unit: Unit): Promise<number> {
  const db = await openDatabase();
  if (unit.id) {
    await db.runAsync(
      `UPDATE units 
       SET name=?, symbol=?, category=?, base_unit=?, conversion_factor=?, description=?, is_active=? 
       WHERE id=?`,
      unit.name, unit.symbol, unit.category, unit.base_unit || null, unit.conversion_factor || null, 
      unit.description || null, unit.is_active ? 1 : 0, unit.id
    );
    return unit.id;
  }
  const result = await db.runAsync(
    `INSERT INTO units 
     (name, symbol, category, base_unit, conversion_factor, description, is_active, created_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    unit.name, unit.symbol, unit.category, unit.base_unit || null, unit.conversion_factor || null, 
    unit.description || null, unit.is_active ? 1 : 0, new Date().toISOString()
  );
  return result.lastInsertRowId as number;
}

export async function listUnits(): Promise<Unit[]> {
  const db = await openDatabase();
  try {
    const rows = await db.getAllAsync<{ id?: number; name: string; symbol: string; category: 'WEIGHT' | 'LENGTH' | 'VOLUME' | 'AREA' | 'COUNT' | 'TIME' | 'OTHER'; base_unit?: string; conversion_factor?: number; description?: string; is_active: number; created_at?: string }>(
      'SELECT * FROM units ORDER BY category, name'
    );
    return rows.map(row => ({ ...row, is_active: row.is_active === 1 }));
  } catch (error) {
    console.error('Error in listUnits:', error);
    return [];
  }
}

export async function deleteUnit(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM units WHERE id=?', id);
}

// Job Work types and functions
export type JobWork = {
  id?: number;
  type: 'IN' | 'OUT';
  job_number: string;
  vendor_id?: number;
  vendor_name?: string; // Keep for backward compatibility during migration
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  delivery_date: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  date: string;
  notes?: string;
  created_at?: string;
};

export type JobWorkMaterial = {
  id?: number;
  job_work_id: number;
  material_id: number;
  material_name?: string;
  material_unit?: string;
  quantity: number;
  rate: number;
  amount: number;
  status: 'SENT' | 'RECEIVED' | 'FINISHED_PRODUCT';
  created_at?: string;
};

export async function upsertJobWork(jobWork: JobWork, materials: JobWorkMaterial[] = []): Promise<number> {
  const db = await openDatabase();
  
  await db.runAsync('BEGIN');
  try {
    let jobWorkId: number;
    
    if (jobWork.id) {
      await db.runAsync(
        `UPDATE job_works 
         SET type=?, job_number=?, vendor_id=?, vendor_name=?, description=?, quantity=?, unit=?, 
             rate=?, amount=?, delivery_date=?, status=?, date=?, notes=? 
         WHERE id=?`,
        jobWork.type, jobWork.job_number, jobWork.vendor_id || null, jobWork.vendor_name || null, jobWork.description,
        jobWork.quantity, jobWork.unit, jobWork.rate, jobWork.amount,
        jobWork.delivery_date, jobWork.status, jobWork.date, jobWork.notes || null, jobWork.id
      );
      jobWorkId = jobWork.id;
      
      // Delete existing materials
      await db.runAsync('DELETE FROM job_work_materials WHERE job_work_id=?', jobWorkId);
    } else {
      const result = await db.runAsync(
        `INSERT INTO job_works 
         (type, job_number, vendor_id, vendor_name, description, quantity, unit, rate, amount, 
          delivery_date, status, date, notes, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        jobWork.type, jobWork.job_number, jobWork.vendor_id || null, jobWork.vendor_name || null, jobWork.description,
        jobWork.quantity, jobWork.unit, jobWork.rate, jobWork.amount,
        jobWork.delivery_date, jobWork.status, jobWork.date, jobWork.notes || null, new Date().toISOString()
      );
      jobWorkId = result.lastInsertRowId as number;
    }
    
    // Insert materials
    for (const material of materials) {
      await db.runAsync(
        `INSERT INTO job_work_materials 
         (job_work_id, material_id, quantity, rate, amount, status, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        jobWorkId, material.material_id, material.quantity, material.rate, 
        material.amount, material.status, new Date().toISOString()
      );
    }
    
    await db.runAsync('COMMIT');
    return jobWorkId;
  } catch (error) {
    await db.runAsync('ROLLBACK');
    throw error;
  }
}

export async function listJobWorks(): Promise<(JobWork & { materials: JobWorkMaterial[]; vendor_name_display?: string })[]> {
  const db = await openDatabase();
  try {
    const jobWorks = await db.getAllAsync<JobWork & { vendor_name_display?: string }>(
      `SELECT jw.*, 
              COALESCE(v.name, jw.vendor_name) as vendor_name_display
       FROM job_works jw
       LEFT JOIN vendors v ON jw.vendor_id = v.id
       ORDER BY datetime(jw.date) DESC`
    );
    
    const result = [];
    for (const jobWork of jobWorks) {
      if (!jobWork.id) continue;
      
      const materials = await db.getAllAsync<JobWorkMaterial & { material_name: string; material_unit: string }>(
        `SELECT jwm.*, m.name as material_name, m.unit as material_unit
         FROM job_work_materials jwm
         JOIN materials m ON jwm.material_id = m.id
         WHERE jwm.job_work_id = ?
         ORDER BY jwm.created_at`,
        jobWork.id
      );
      
      result.push({ ...jobWork, materials });
    }
    
    return result;
  } catch (error) {
    console.error('Error in listJobWorks:', error);
    return [];
  }
}

export async function deleteJobWork(id: number): Promise<void> {
  const db = await openDatabase();
  await db.runAsync('DELETE FROM job_works WHERE id=?', id);
  // Materials will be deleted by CASCADE
}

export { debugMaterialMovements } from './debug';
