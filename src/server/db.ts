import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'nutriscan.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    avatar_url TEXT,
    dietary_preferences TEXT NOT NULL DEFAULT '["balanced"]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
    preferred_units TEXT NOT NULL DEFAULT 'metric',
    dietary_preferences TEXT NOT NULL DEFAULT '["balanced"]',
    retain_scan_images INTEGER NOT NULL DEFAULT 1,
    notification_preferences TEXT NOT NULL DEFAULT '{"weeklyDigest":true,"portionTips":true}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS food_scans (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
    meal_title TEXT NOT NULL,
    image_url TEXT,
    retain_image INTEGER NOT NULL DEFAULT 0,
    scan_status TEXT NOT NULL DEFAULT 'completed',
    total_calories REAL NOT NULL DEFAULT 0,
    total_protein REAL NOT NULL DEFAULT 0,
    total_carbs REAL NOT NULL DEFAULT 0,
    total_fat REAL NOT NULL DEFAULT 0,
    total_fibre REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scan_items (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL REFERENCES food_scans(id) ON DELETE CASCADE,
    food_name TEXT NOT NULL,
    food_category TEXT NOT NULL,
    observed_cues TEXT NOT NULL DEFAULT '[]',
    inferred_ingredients TEXT NOT NULL DEFAULT '[]',
    uncertainties TEXT NOT NULL DEFAULT '[]',
    estimated_portion REAL NOT NULL DEFAULT 100,
    portion_unit TEXT NOT NULL DEFAULT 'g',
    portion_multiplier REAL NOT NULL DEFAULT 1,
    estimated_calories REAL,
    protein REAL,
    carbohydrates REAL,
    fat REAL,
    fibre REAL,
    sugar REAL,
    sodium REAL,
    saturated_fat REAL,
    micronutrients TEXT NOT NULL DEFAULT '[]',
    nutritional_source TEXT NOT NULL,
    confidence_score REAL NOT NULL DEFAULT 0.7,
    matched_catalog_id TEXT
  );

  CREATE TABLE IF NOT EXISTS health_insights (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL UNIQUE REFERENCES food_scans(id) ON DELETE CASCADE,
    benefits TEXT NOT NULL DEFAULT '[]',
    concerns TEXT NOT NULL DEFAULT '[]',
    dietary_observations TEXT NOT NULL DEFAULT '[]',
    portion_guidance TEXT NOT NULL DEFAULT '',
    healthier_alternatives TEXT NOT NULL DEFAULT '[]',
    meal_balance_suggestions TEXT NOT NULL DEFAULT '[]',
    preparation_notes TEXT NOT NULL DEFAULT '',
    disclaimer TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS api_usage_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    endpoint TEXT NOT NULL,
    user_id TEXT,
    status_code INTEGER NOT NULL,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS system_secrets (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS daily_meal_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    log_date TEXT NOT NULL,
    meal_slot TEXT NOT NULL,
    food_name TEXT NOT NULL,
    serving_amount REAL NOT NULL DEFAULT 100,
    serving_unit TEXT NOT NULL DEFAULT 'g',
    cooking_method TEXT NOT NULL DEFAULT 'original',
    calories REAL NOT NULL DEFAULT 0,
    protein REAL NOT NULL DEFAULT 0,
    carbohydrates REAL NOT NULL DEFAULT 0,
    fat REAL NOT NULL DEFAULT 0,
    fibre REAL NOT NULL DEFAULT 0,
    sodium REAL,
    source TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS meal_plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    duration_type TEXT NOT NULL,
    goal TEXT NOT NULL,
    days_json TEXT NOT NULL,
    disclaimer TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS grocery_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    quantity TEXT NOT NULL DEFAULT '1 unit',
    category TEXT NOT NULL DEFAULT 'Other',
    checked INTEGER NOT NULL DEFAULT 0,
    plan_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assistant_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    referenced_foods TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_targets (
    user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    daily_calories INTEGER NOT NULL DEFAULT 2000,
    protein_grams INTEGER NOT NULL DEFAULT 90,
    carbs_grams INTEGER NOT NULL DEFAULT 240,
    fat_grams INTEGER NOT NULL DEFAULT 65,
    fibre_grams INTEGER NOT NULL DEFAULT 28,
    water_ml INTEGER NOT NULL DEFAULT 2500,
    goal_mode TEXT NOT NULL DEFAULT 'maintain',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS hydration_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    log_date TEXT NOT NULL,
    amount_ml INTEGER NOT NULL,
    beverage TEXT NOT NULL DEFAULT 'Water',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS saved_meals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    meal_slot TEXT NOT NULL DEFAULT 'lunch',
    total_calories INTEGER NOT NULL DEFAULT 0,
    total_protein REAL NOT NULL DEFAULT 0,
    total_carbs REAL NOT NULL DEFAULT 0,
    total_fat REAL NOT NULL DEFAULT 0,
    total_fibre REAL NOT NULL DEFAULT 0,
    items_json TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL DEFAULT 'Saved User Meal',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_food_scans_user_created ON food_scans(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_scan_items_scan_id ON scan_items(scan_id);
  CREATE INDEX IF NOT EXISTS idx_api_logs_created ON api_usage_logs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date ON daily_meal_logs(user_id, log_date DESC);
  CREATE INDEX IF NOT EXISTS idx_meal_plans_user ON meal_plans(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_grocery_user ON grocery_items(user_id, checked, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_assistant_user ON assistant_messages(user_id, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_hydration_user_date ON hydration_logs(user_id, log_date DESC);
  CREATE INDEX IF NOT EXISTS idx_saved_meals_user ON saved_meals(user_id, created_at DESC);
`);

export function logApiUsage(params: {
  endpoint: string;
  userId?: string | null;
  statusCode: number;
  latencyMs: number;
  errorMessage?: string | null;
}) {
  try {
    const stmt = db.prepare(
      `INSERT INTO api_usage_logs (endpoint, user_id, status_code, latency_ms, error_message)
       VALUES (?, ?, ?, ?, ?)`
    );
    stmt.run(
      params.endpoint,
      params.userId ?? null,
      params.statusCode,
      Math.max(0, Math.round(params.latencyMs)),
      params.errorMessage ? params.errorMessage.slice(0, 300) : null
    );
  } catch (err) {
    console.error('Failed to log API usage:', err);
  }
}
