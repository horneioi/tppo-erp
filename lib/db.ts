import { Pool } from 'pg'

const globalForPostgres = globalThis as typeof globalThis & {
  warehousePool?: Pool
}

export const pool =
  globalForPostgres.warehousePool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 8,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'warehouse-mvp',
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPostgres.warehousePool = pool
}
