// Persistence. Uses PostgreSQL when DATABASE_URL is set, else a local JSON file (dev only).
// Every write goes through `update(id, fn)`, which applies a mutation to the latest copy
// of the trip atomically (row lock in Postgres, a per-trip queue for the file store),
// so two people editing at the same time never overwrite each other's changes.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

class FileStore {
  constructor(file) {
    this.file = file;
    this.data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    this.queues = new Map();
  }
  async init() {}
  async get(id) { return this.data[id] ? structuredClone(this.data[id]) : null; }
  async getByCode(code) {
    const t = Object.values(this.data).find((x) => x.code === code);
    return t ? structuredClone(t) : null;
  }
  async create(trip) { this.data[trip.id] = trip; this.flush(); return trip; }
  async update(id, fn) {
    const prev = this.queues.get(id) || Promise.resolve();
    const run = prev.catch(() => {}).then(async () => {
      const cur = this.data[id];
      if (!cur) throw Object.assign(new Error('Trip not found'), { status: 404 });
      const next = structuredClone(cur);
      const result = await fn(next);
      next.version = (next.version || 0) + 1;
      next.updatedAt = new Date().toISOString();
      this.data[id] = next;
      this.flush();
      return { trip: next, result };
    });
    this.queues.set(id, run);
    return run;
  }
  flush() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data));
  }
}

class PgStore {
  constructor(url) {
    this.pool = new pg.Pool({
      connectionString: url,
      ssl: process.env.PGSSL === 'true' || /sslmode=require|neon\.tech|supabase|vercel-storage/.test(url) ? { rejectUnauthorized: false } : false,
      max: process.env.VERCEL ? 1 : 5,
    });
  }
  async init() {
    await this.pool.query(`CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, doc JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT now())`);
  }
  async get(id) {
    const r = await this.pool.query('SELECT doc FROM trips WHERE id=$1', [id]);
    return r.rows[0]?.doc || null;
  }
  async getByCode(code) {
    const r = await this.pool.query('SELECT doc FROM trips WHERE code=$1', [code]);
    return r.rows[0]?.doc || null;
  }
  async create(trip) {
    await this.pool.query('INSERT INTO trips (id, code, doc) VALUES ($1,$2,$3)', [trip.id, trip.code, trip]);
    return trip;
  }
  async update(id, fn) {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      const r = await c.query('SELECT doc FROM trips WHERE id=$1 FOR UPDATE', [id]);
      if (!r.rows[0]) throw Object.assign(new Error('Trip not found'), { status: 404 });
      const next = r.rows[0].doc;
      const result = await fn(next);
      next.version = (next.version || 0) + 1;
      next.updatedAt = new Date().toISOString();
      await c.query('UPDATE trips SET doc=$2, updated_at=now() WHERE id=$1', [id, next]);
      await c.query('COMMIT');
      return { trip: next, result };
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      c.release();
    }
  }
}

// Finds the Postgres URL. Vercel's Neon/Postgres integrations may add a custom prefix (e.g. STORAGE_DATABASE_URL).
export function databaseUrl() {
  const env = process.env;
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (env.POSTGRES_URL) return env.POSTGRES_URL;
  const isPg = (k) => /^postgres(ql)?:\/\//.test(env[k] || '');
  const keys = Object.keys(env).filter(isPg);
  const rank = (k) => (/_DATABASE_URL$|_POSTGRES_URL$/.test(k) ? 0 : /UNPOOLED|NON_POOLING/.test(k) ? 2 : 1);
  keys.sort((a, b) => rank(a) - rank(b));
  return keys[0] ? env[keys[0]] : null;
}

class MissingDb {
  async init() {
    const hints = Object.keys(process.env).filter((k) => /DATABASE|POSTGRES|^PG|NEON/i.test(k));
    throw Object.assign(new Error(`No database is connected. In Vercel: Storage → Create Database → Neon, connect it to THIS project (all environments), then redeploy. Database-like variables seen: ${hints.join(', ') || 'none'}`), { status: 503 });
  }
}

export function createStore() {
  const url = databaseUrl();
  if (url) return new PgStore(url);
  if (process.env.VERCEL) return new MissingDb();
  console.warn('DATABASE_URL not set: using local file store (./data/trips.json)');
  return new FileStore(path.resolve('data/trips.json'));
}
