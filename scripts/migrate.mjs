import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to initialize the warehouse database.')
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })

try {
  const schemaPath = fileURLToPath(new URL('../db/schema.sql', import.meta.url))
  const schema = await readFile(schemaPath, 'utf8')
  await pool.query(schema)
  process.stdout.write('Warehouse database schema is ready.\n')
} finally {
  await pool.end()
}
