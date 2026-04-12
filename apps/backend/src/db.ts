import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = process.env.PAPER_DATA_DIR
  ? path.resolve(process.env.PAPER_DATA_DIR)
  : path.resolve(__dirname, '../../../data')
const SCHEMA_VERSION = 2

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

export const db = new Database(path.join(dataDir, 'paper-trading.db'))

db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`)

const currentVersion = Number(
  db.prepare<[string], { value: string }>('SELECT value FROM app_meta WHERE key = ?')
    .get('schema_version')?.value ?? '0',
)

if (currentVersion !== SCHEMA_VERSION) {
  db.exec(`
    DROP TABLE IF EXISTS wallets;
    DROP TABLE IF EXISTS positions;
    DROP TABLE IF EXISTS fills;
    DROP TABLE IF EXISTS equity_snapshots;
  `)
}

db.exec(`
  CREATE TABLE IF NOT EXISTS wallets (
    address TEXT PRIMARY KEY,
    cash_balance REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS positions (
    wallet_address TEXT NOT NULL,
    coin TEXT NOT NULL,
    size REAL NOT NULL,
    entry_price REAL NOT NULL,
    margin_used REAL NOT NULL,
    leverage REAL NOT NULL,
    margin_mode TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (wallet_address, coin)
  );

  CREATE TABLE IF NOT EXISTS fills (
    id TEXT PRIMARY KEY,
    wallet_address TEXT NOT NULL,
    coin TEXT NOT NULL,
    side TEXT NOT NULL,
    margin_mode TEXT NOT NULL,
    event_type TEXT NOT NULL,
    size REAL NOT NULL,
    price REAL NOT NULL,
    notional REAL NOT NULL,
    leverage REAL NOT NULL,
    realized_pnl REAL NOT NULL,
    fee REAL NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS equity_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    wallet_address TEXT NOT NULL,
    equity REAL NOT NULL,
    created_at INTEGER NOT NULL
  );
`)

db.prepare(
  'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
).run('schema_version', String(SCHEMA_VERSION))
