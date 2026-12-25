import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getWarehouseUser } from '@/lib/api-auth'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })

  const { id } = await params
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: 'Некорректный идентификатор.' }, { status: 400 })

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
      `UPDATE products
       SET name = $1, article = $2, unit = $3, min_stock = $4,
           is_deficit = current_stock <= $4, updated_at = now()
       WHERE id = $5
       RETURNING id, name, article, unit, min_stock, current_stock, is_deficit, updated_at`,
      [name, article, unit, minStock, id],
    )
    if (!rows[0]) return NextResponse.json({ error: 'Товар не найден.' }, { status: 404 })
    return NextResponse.json({ product: rows[0] })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'Товар с таким артикулом уже существует.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Не удалось сохранить товар.' }, { status: 503 })
  }
}
