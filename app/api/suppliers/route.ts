import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getWarehouseUser } from '@/lib/api-auth'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })

  try {
    const { rows } = await pool.query(`
      SELECT s.id, s.company_name, s.contact_info,
        COALESCE(array_agg(p.name ORDER BY p.name) FILTER (WHERE p.id IS NOT NULL), '{}') AS products
      FROM suppliers s
      LEFT JOIN supplier_products sp ON sp.supplier_id = s.id
      LEFT JOIN products p ON p.id = sp.product_id
      GROUP BY s.id
      ORDER BY s.company_name ASC
    `)
    return NextResponse.json({ suppliers: rows })
  } catch {
    return NextResponse.json({ error: 'Не удалось загрузить поставщиков.' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })
  if (user.role !== 'admin') return NextResponse.json({ error: 'Недостаточно прав.' }, { status: 403 })

  let body: { companyName?: unknown; contactInfo?: unknown; productIds?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Некорректные данные формы.' }, { status: 400 })
  }

  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : ''
  const contactInfo = typeof body.contactInfo === 'string' ? body.contactInfo.trim() : ''
  const productIds = Array.isArray(body.productIds) ? body.productIds : []
  if (!companyName || companyName.length > 255 || !contactInfo || contactInfo.length > 255) {
    return NextResponse.json({ error: 'Укажите название компании и контактные данные.' }, { status: 400 })
  }
  if (productIds.length > 100 || productIds.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)) {
    return NextResponse.json({ error: 'Некорректный список товаров.' }, { status: 400 })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const supplier = await client.query(
      'INSERT INTO suppliers (company_name, contact_info) VALUES ($1, $2) RETURNING id, company_name, contact_info',
      [companyName, contactInfo],
    )
    for (const productId of [...new Set(productIds.map(Number))]) {
      await client.query(
        'INSERT INTO supplier_products (supplier_id, product_id) VALUES ($1, $2)',
        [supplier.rows[0].id, productId],
      )
    }
    await client.query('COMMIT')
    return NextResponse.json({ supplier: supplier.rows[0] }, { status: 201 })
  } catch (error) {
    await client.query('ROLLBACK')
    if ((error as { code?: string }).code === '23503') {
      return NextResponse.json({ error: 'Один из выбранных товаров не найден.' }, { status: 400 })
    }
    return NextResponse.json({ error: 'Не удалось сохранить поставщика.' }, { status: 503 })
  } finally {
    client.release()
  }
}
