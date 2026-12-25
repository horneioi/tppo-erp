import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getWarehouseUser } from '@/lib/api-auth'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })

  try {
    const { rows } = await pool.query(`
      SELECT id, name, article, unit, min_stock, current_stock, is_deficit, updated_at
      FROM products
      ORDER BY is_deficit DESC, name ASC
    `)
    return NextResponse.json({ products: rows })
  } catch {
    return NextResponse.json({ error: 'Не удалось загрузить товары из базы данных.' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })

  let body: { name?: unknown; article?: unknown; unit?: unknown; minStock?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Некорректные данные формы.' }, { status: 400 })
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const article = typeof body.article === 'string' ? body.article.trim() : ''
  const unit = typeof body.unit === 'string' ? body.unit.trim() : ''
  const minStock = Number(body.minStock)

  if (!name || name.length > 255 || !article || article.length > 100 || !unit || unit.length > 20) {
    return NextResponse.json({ error: 'Проверьте название, артикул и единицу измерения.' }, { status: 400 })
  }
  if (!Number.isSafeInteger(minStock) || minStock < 0) {
    return NextResponse.json({ error: 'Минимальный остаток должен быть целым числом от нуля.' }, { status: 400 })
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO products (name, article, unit, min_stock, current_stock, is_deficit)
       VALUES ($1, $2, $3, $4, 0, true)
       RETURNING id, name, article, unit, min_stock, current_stock, is_deficit, updated_at`,
      [name, article, unit, minStock],
    )
    return NextResponse.json({ product: rows[0] }, { status: 201 })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'Товар с таким артикулом уже существует.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Не удалось сохранить товар.' }, { status: 503 })
  }
}
