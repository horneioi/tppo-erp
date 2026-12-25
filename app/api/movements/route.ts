import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { getWarehouseUser } from '@/lib/api-auth'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })
  if (user.role !== 'admin') return NextResponse.json({ error: 'Недостаточно прав.' }, { status: 403 })

  try {
    const { rows } = await pool.query(`
      SELECT l.id, l.created_at, l.operation_type, l.quantity, l.purchase_price,
        p.name AS product_name, p.article, p.unit, u.name AS user_name,
        s.company_name AS supplier_name
      FROM operation_logs l
      JOIN products p ON p.id = l.product_id
      JOIN "user" u ON u.id = l.user_id
      LEFT JOIN suppliers s ON s.id = l.supplier_id
      ORDER BY l.created_at DESC
      LIMIT 250
    `)
    return NextResponse.json({ operations: rows })
  } catch {
    return NextResponse.json({ error: 'Не удалось загрузить журнал операций.' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const user = await getWarehouseUser()
  if (!user) return NextResponse.json({ error: 'Требуется войти в систему.' }, { status: 401 })

  let body: {
    type?: unknown
    productId?: unknown
    quantity?: unknown
    supplierId?: unknown
    purchasePrice?: unknown
    receiptDate?: unknown
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Некорректные данные формы.' }, { status: 400 })
  }

  const type = body.type
  const productId = Number(body.productId)
  const quantity = Number(body.quantity)
  const supplierId = Number(body.supplierId)
  const purchasePrice = Number(body.purchasePrice)
  const receiptDate = typeof body.receiptDate === 'string' ? body.receiptDate : ''

  if (type !== 'receipt' && type !== 'write_off') {
    return NextResponse.json({ error: 'Неизвестный тип операции.' }, { status: 400 })
  }
  if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 1_000_000) {
    return NextResponse.json({ error: 'Укажите товар и целое количество от 1 до 1 000 000.' }, { status: 400 })
  }
  if (type === 'receipt' && (!Number.isSafeInteger(supplierId) || supplierId <= 0 || !Number.isFinite(purchasePrice) || purchasePrice < 0 || purchasePrice > 1_000_000_000 || !/^\d{4}-\d{2}-\d{2}$/.test(receiptDate))) {
    return NextResponse.json({ error: 'Для прихода укажите поставщика, дату и закупочную цену.' }, { status: 400 })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const productResult = await client.query(
      'SELECT id, current_stock, min_stock FROM products WHERE id = $1 FOR UPDATE',
      [productId],
    )
    const product = productResult.rows[0]
    if (!product) {
      await client.query('ROLLBACK')
      return NextResponse.json({ error: 'Товар не найден.' }, { status: 404 })
    }

    const currentStock = Number(product.current_stock)
    if (type === 'write_off' && currentStock < quantity) {
      await client.query('ROLLBACK')
      return NextResponse.json({ error: `Недостаточно товара на складе. Доступно: ${currentStock}.` }, { status: 409 })
    }

    if (type === 'receipt') {
      const supplierResult = await client.query('SELECT id FROM suppliers WHERE id = $1', [supplierId])
      if (!supplierResult.rows[0]) {
        await client.query('ROLLBACK')
        return NextResponse.json({ error: 'Поставщик не найден.' }, { status: 400 })
      }
      const receipt = await client.query(
        'INSERT INTO receipts (supplier_id, user_id, receipt_date) VALUES ($1, $2, $3) RETURNING id',
        [supplierId, user.id, receiptDate],
      )
      await client.query(
        'INSERT INTO receipt_items (receipt_id, product_id, quantity, purchase_price) VALUES ($1, $2, $3, $4)',
        [receipt.rows[0].id, productId, quantity, purchasePrice],
      )
    } else {
      await client.query(
        'INSERT INTO write_offs (product_id, user_id, quantity) VALUES ($1, $2, $3)',
        [productId, user.id, quantity],
      )
    }

    const newStock = type === 'receipt' ? currentStock + quantity : currentStock - quantity
    await client.query(
      'UPDATE products SET current_stock = $1, is_deficit = $1 <= min_stock, updated_at = now() WHERE id = $2',
      [newStock, productId],
    )
    await client.query(
      `INSERT INTO operation_logs (user_id, operation_type, product_id, quantity, supplier_id, purchase_price)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [user.id, type, productId, quantity, type === 'receipt' ? supplierId : null, type === 'receipt' ? purchasePrice : null],
    )
    await client.query('COMMIT')
    return NextResponse.json({ currentStock: newStock }, { status: 201 })
  } catch {
    await client.query('ROLLBACK')
    return NextResponse.json({ error: 'Не удалось провести операцию. Проверьте данные и подключение к базе.' }, { status: 503 })
  } finally {
    client.release()
  }
}
