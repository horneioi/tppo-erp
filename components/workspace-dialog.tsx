'use client'

import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'

type Product = { id: number; name: string; article: string; unit: string; min_stock: number }
type Supplier = { id: number; company_name: string }
export type DialogKind = 'product' | 'movement' | 'supplier'

type Props = {
  kind: DialogKind
  products: Product[]
  suppliers: Supplier[]
  initialProduct?: Product
  error?: string
  saving?: boolean
  onClose: () => void
  onSubmit: (data: Record<string, unknown>) => Promise<void>
}

export function WorkspaceDialog({ kind, products, suppliers, initialProduct, error, saving, onClose, onSubmit }: Props) {
  const [movementType, setMovementType] = useState<'receipt' | 'write_off'>('receipt')
  const [selectedProducts, setSelectedProducts] = useState<string[]>([])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: string) => String(form.get(key) ?? '').trim()

    if (kind === 'product') {
      await onSubmit({
        name: value('name'),
        article: value('article'),
        unit: value('unit'),
        minStock: Number(value('minStock')),
      })
    } else if (kind === 'supplier') {
      await onSubmit({
        companyName: value('companyName'),
        contactInfo: value('contactInfo'),
        productIds: selectedProducts.map(Number),
      })
    } else {
      await onSubmit({
        type: movementType,
        productId: Number(value('productId')),
        quantity: Number(value('quantity')),
        supplierId: movementType === 'receipt' ? Number(value('supplierId')) : 0,
        purchasePrice: movementType === 'receipt' ? Number(value('purchasePrice')) : 0,
        receiptDate: value('receiptDate'),
      })
    }
  }

  const title = kind === 'product'
    ? initialProduct ? 'Изменить товар' : 'Новая карточка товара'
    : kind === 'supplier' ? 'Новый поставщик' : 'Складская операция'

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-header">
          <div><p className="eyebrow">СКЛАД · ФОРМА</p><h2 id="dialog-title">{title}</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Закрыть"><X size={19} /></button>
        </div>

        <form className="dialog-form" onSubmit={submit}>
          {kind === 'product' && <>
            <label className="field-label">Название товара
              <input name="name" defaultValue={initialProduct?.name} placeholder="Например, Кабель силовой 3×2.5" maxLength={255} required />
            </label>
            <div className="form-grid">
              <label className="field-label">Артикул
                <input name="article" defaultValue={initialProduct?.article} placeholder="CBL-325" maxLength={100} required />
              </label>
              <label className="field-label">Ед. измерения
                <input name="unit" defaultValue={initialProduct?.unit} placeholder="шт." maxLength={20} required />
              </label>
            </div>
            <label className="field-label">Минимальный остаток
              <input name="minStock" type="number" min="0" step="1" defaultValue={initialProduct?.min_stock ?? 0} required />
            </label>
            <p className="form-hint">Начальное количество добавляется через операцию прихода.</p>
          </>}

          {kind === 'movement' && <>
            <div className="segmented-control" role="group" aria-label="Вид операции">
              <button type="button" className={movementType === 'receipt' ? 'selected' : ''} onClick={() => setMovementType('receipt')}>Приход</button>
              <button type="button" className={movementType === 'write_off' ? 'selected' : ''} onClick={() => setMovementType('write_off')}>Списание</button>
            </div>
            <label className="field-label">Товар
              <select name="productId" required defaultValue="">
                <option value="" disabled>Выберите товар</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.article}</option>)}
              </select>
            </label>
            <div className="form-grid">
              <label className="field-label">Количество
                <input name="quantity" type="number" min="1" max="1000000" step="1" placeholder="0" required />
              </label>
              {movementType === 'receipt' && <label className="field-label">Дата прихода
                <input name="receiptDate" type="date" defaultValue={new Date().toLocaleDateString('en-CA')} required />
              </label>}
            </div>
            {movementType === 'receipt' && <>
              <label className="field-label">Поставщик
                <select name="supplierId" required defaultValue="">
                  <option value="" disabled>Выберите поставщика</option>
                  {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.company_name}</option>)}
                </select>
              </label>
              <label className="field-label">Закупочная цена за единицу
                <input name="purchasePrice" type="number" min="0" step="0.01" placeholder="0,00" required />
              </label>
            </>}
          </>}

          {kind === 'supplier' && <>
            <label className="field-label">Название компании
              <input name="companyName" placeholder="ООО «Поставщик»" maxLength={255} required />
            </label>
            <label className="field-label">Контактные данные
              <input name="contactInfo" placeholder="Телефон или email" maxLength={255} required />
            </label>
            <fieldset className="product-picker">
              <legend>Поставляемые товары <span>(необязательно)</span></legend>
              <div className="product-picker-list">
                {products.length === 0 && <p className="form-hint">Сначала добавьте карточки товаров.</p>}
                {products.map((product) => <label key={product.id} className="checkbox-row">
                  <input type="checkbox" checked={selectedProducts.includes(String(product.id))} onChange={(event) => setSelectedProducts((current) => event.target.checked ? [...current, String(product.id)] : current.filter((id) => id !== String(product.id)))} />
                  <span>{product.name}</span><small>{product.article}</small>
                </label>)}
              </div>
            </fieldset>
          </>}

          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button className="button button-quiet" type="button" onClick={onClose}>Отмена</button>
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Сохраняю…' : 'Сохранить'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}
