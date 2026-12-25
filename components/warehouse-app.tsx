'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Bell, Boxes,
  Check, ChevronDown, CircleHelp, ClipboardList, Clock3, LayoutDashboard,
  LogOut, Package, Plus, Search, Settings2, ShieldCheck, Truck, Users,
} from 'lucide-react'
import { signOut, useSession } from '@/lib/auth-client'
import { SignInScreen } from '@/components/sign-in-screen'
import { WorkspaceDialog, type DialogKind } from '@/components/workspace-dialog'

type Product = {
  id: number; name: string; article: string; unit: string
  min_stock: number; current_stock: number; is_deficit: boolean
}
type Supplier = { id: number; company_name: string; contact_info: string; products: string[] }
type Operation = {
  id: number; created_at: string; operation_type: 'receipt' | 'write_off'; quantity: number
  purchase_price: number | null; product_name: string; article: string; unit: string
  user_name: string; supplier_name: string | null
}
type ApiError = Error & { status?: number }
type Tab = 'overview' | 'products' | 'movements' | 'suppliers' | 'history'

async function fetcher<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin' })
  const result = await response.json()
  if (!response.ok) {
    const error = new Error(result.error ?? 'Не удалось загрузить данные.') as ApiError
    error.status = response.status
    throw error
  }
  return result as T
}

const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Обзор', icon: LayoutDashboard },
  { id: 'products', label: 'Товары', icon: Package },
  { id: 'movements', label: 'Приход и расход', icon: ArrowLeftRight },
  { id: 'suppliers', label: 'Поставщики', icon: Truck },
  { id: 'history', label: 'Журнал операций', icon: ClipboardList },
]

function formatDate(value: string) {
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export function WarehouseApp() {
  const { data: session, isPending: sessionPending } = useSession()
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const [editingProduct, setEditingProduct] = useState<Product | undefined>()
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const user = session?.user as ({ id: string; name: string; email: string; role?: 'admin' | 'storekeeper' } | undefined)
  const isAdmin = user?.role === 'admin'
  const { data: inventoryData, error: inventoryError, isLoading: inventoryLoading, mutate: mutateInventory } = useSWR<{ products: Product[] }>('/api/inventory', fetcher, { refreshInterval: 30_000 })
  const supplierKey = activeTab === 'overview' || activeTab === 'suppliers' || dialog === 'movement' ? '/api/suppliers' : null
  const { data: supplierData, mutate: mutateSuppliers } = useSWR<{ suppliers: Supplier[] }>(supplierKey, fetcher)
  const { data: operationsData, error: operationsError, isLoading: operationsLoading, mutate: mutateOperations } = useSWR<{ operations: Operation[] }>(isAdmin && activeTab === 'history' ? '/api/movements' : null, fetcher)

  const products = inventoryData?.products ?? []
  const suppliers = supplierData?.suppliers ?? []
  const deficitCount = products.filter((product) => product.is_deficit).length
  const totalItems = products.reduce((sum, product) => sum + Number(product.current_stock), 0)
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru-RU')
    return products.filter((product) => !query || `${product.name} ${product.article}`.toLocaleLowerCase('ru-RU').includes(query))
  }, [products, search])

  function openDialog(kind: DialogKind, product?: Product) {
    setFormError('')
    setEditingProduct(product)
    setDialog(kind)
  }

  async function submitForm(data: Record<string, unknown>) {
    setSaving(true)
    setFormError('')
    try {
      const endpoint = dialog === 'product' && editingProduct ? `/api/inventory/${editingProduct.id}`
        : dialog === 'product' ? '/api/inventory'
          : dialog === 'supplier' ? '/api/suppliers' : '/api/movements'
      const method = dialog === 'product' && editingProduct ? 'PATCH' : 'POST'
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Не удалось сохранить данные.')
      setDialog(null)
      setEditingProduct(undefined)
      setNotice(dialog === 'movement' ? 'Складская операция проведена.' : dialog === 'supplier' ? 'Поставщик добавлен.' : 'Карточка товара сохранена.')
      window.setTimeout(() => setNotice(''), 3200)
      await Promise.all([mutateInventory(), mutateSuppliers(), mutateOperations()])
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Не удалось сохранить данные.')
    } finally {
      setSaving(false)
    }
  }

  if (sessionPending) return <main className="loading-screen"><span className="loading-mark"><Boxes size={20} /></span><p>Подключаем рабочее пространство…</p></main>
  if (!session?.user) return <SignInScreen />

  const tabTitle = navItems.find((item) => item.id === activeTab)?.label ?? 'Обзор'

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a href="#home" className="brand-lockup sidebar-brand" aria-label="Резерв — главная">
          <span className="brand-mark"><Boxes size={19} strokeWidth={1.8} /></span><span>РЕЗЕРВ<span className="brand-dot">.</span></span>
        </a>
        <div className="workspace-label"><span>РАБОЧЕЕ ПРОСТРАНСТВО</span><ChevronDown size={14} /></div>
        <nav className="main-nav" aria-label="Основная навигация">
          <p className="nav-caption">СКЛАД</p>
          {navItems.filter((item) => item.id !== 'history' || isAdmin).map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={`nav-link ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {id === 'products' && deficitCount > 0 && <span className="nav-count">{deficitCount}</span>}
            </button>
          ))}
          <p className="nav-caption nav-caption-later">СИСТЕМА</p>
          <div className="nav-link nav-link-disabled" title="Доступно в следующих версиях"><Users size={17} /><span>Пользователи</span><span className="soon-label">позже</span></div>
          <div className="nav-link nav-link-disabled" title="Доступно в следующих версиях"><Settings2 size={17} /><span>Настройки</span></div>
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-status"><span className="status-light" /><div><strong>Склад активен</strong><small>База данных подключена</small></div></div>
          <div className="sidebar-user">
            <span className="avatar">{user?.name?.slice(0, 1).toLocaleUpperCase('ru-RU') ?? 'С'}</span>
            <span className="sidebar-user-name"><strong>{user?.name ?? 'Сотрудник'}</strong><small>{isAdmin ? 'Администратор' : 'Кладовщик'}</small></span>
            <button className="icon-button signout-button" aria-label="Выйти" title="Выйти" onClick={() => signOut()}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="breadcrumbs"><span>Склад</span><ArrowRight size={13} /><strong>{tabTitle}</strong></div>
          <div className="topbar-actions">
            <span className="date-chip"><Clock3 size={14} />{new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date())}</span>
            <span className="topbar-separator" />
            <span className="role-chip"><ShieldCheck size={14} />{isAdmin ? 'Администратор' : 'Кладовщик'}</span>
            <button className="icon-button notification-button" aria-label="Уведомления о дефиците"><Bell size={17} />{deficitCount > 0 && <i />}</button>
          </div>
        </header>

        <div className="mobile-tabs" aria-label="Разделы склада">
          {navItems.filter((item) => item.id !== 'history' || isAdmin).map(({ id, label }) => <button key={id} className={activeTab === id ? 'active' : ''} onClick={() => setActiveTab(id)}>{label}</button>)}
        </div>

        <div className="page-content">
          {inventoryError ? <div className="connection-error" role="alert">
            <span className="connection-error-icon"><CircleHelp size={20} /></span>
            <div><h2>Нет подключения к базе склада</h2><p>{inventoryError.message} Убедитесь, что приложение запущено в той же сети, что и PostgreSQL.</p></div>
            <button className="button button-quiet" onClick={() => mutateInventory()}>Повторить</button>
          </div> : null}

          {notice && <div className="notice-banner" role="status"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Закрыть уведомление">×</button></div>}

          {activeTab === 'overview' && <>
            <div className="page-heading-row">
              <div><p className="eyebrow">ПАНЕЛЬ СКЛАДА</p><h1>Добрый день, {user?.name?.split(' ')[0] ?? 'коллега'}</h1><p className="page-subtitle">Краткий срез текущих остатков и состояния склада.</p></div>
              <button className="button button-primary" onClick={() => openDialog('movement')}><Plus size={16} />Операция</button>
            </div>
            <div className="metrics-grid">
              <article className="metric-card"><div className="metric-top"><span>Позиций в каталоге</span><span className="metric-icon"><Package size={17} /></span></div><strong>{inventoryLoading ? '—' : products.length}</strong><small>карточек товаров</small></article>
              <article className="metric-card metric-alert"><div className="metric-top"><span>Ниже минимума</span><span className="metric-icon alert-icon"><ArrowDownLeft size={17} /></span></div><strong>{inventoryLoading ? '—' : deficitCount}</strong><small>{deficitCount ? 'требуют внимания' : 'дефицитных позиций нет'}</small></article>
              <article className="metric-card"><div className="metric-top"><span>Всего на складе</span><span className="metric-icon"><Boxes size={17} /></span></div><strong>{inventoryLoading ? '—' : totalItems.toLocaleString('ru-RU')}</strong><small>единиц товара</small></article>
              <article className="metric-card"><div className="metric-top"><span>Поставщики</span><span className="metric-icon"><Truck size={17} /></span></div><strong>{supplierData?.suppliers.length ?? '—'}</strong><small>{supplierData ? 'в справочнике' : 'загрузка справочника'}</small></article>
            </div>
            <section className="content-panel stock-panel">
              <div className="panel-heading"><div><h2>Контроль остатков</h2><p>Товары у минимального порога и ниже него</p></div><button className="text-link" onClick={() => setActiveTab('products')}>Все товары <ArrowRight size={14} /></button></div>
              {products.filter((product) => product.is_deficit).length > 0 ? <ProductTable products={products.filter((product) => product.is_deficit).slice(0, 5)} onEdit={(product) => openDialog('product', product)} /> : <div className="empty-state"><span className="empty-icon"><Check size={19} /></span><div><strong>Все остатки в норме</strong><p>Когда товар достигнет минимального уровня, он появится здесь.</p></div></div>}
            </section>
            <div className="overview-bottom">
              <section className="content-panel quick-panel"><div className="panel-heading"><div><h2>Быстрые действия</h2><p>Частые операции склада</p></div></div><div className="quick-actions"><button onClick={() => openDialog('movement')}><span className="quick-action-icon"><ArrowDownLeft size={17} /></span><span><strong>Оформить приход</strong><small>Добавить товар на склад</small></span><ArrowRight size={15} /></button><button onClick={() => openDialog('movement')}><span className="quick-action-icon quiet"><ArrowUpRight size={17} /></span><span><strong>Оформить списание</strong><small>Уменьшить остаток товара</small></span><ArrowRight size={15} /></button></div></section>
              <section className="content-panel attention-panel"><div className="attention-mark"><Bell size={18} /></div><div><p className="eyebrow">КОНТРОЛЬ ЗАПАСОВ</p><h3>{deficitCount ? `${deficitCount} позиции требуют внимания` : 'Склад в рабочем состоянии'}</h3><p>{deficitCount ? 'Проверьте минимальный запас или оформите новое поступление.' : 'Система проверяет остатки после каждой операции.'}</p></div></section>
            </div>
          </>}

          {activeTab === 'products' && <>
            <div className="page-heading-row"><div><p className="eyebrow">НОМЕНКЛАТУРА</p><h1>Товары</h1><p className="page-subtitle">Карточки номенклатуры и фактические остатки.</p></div><button className="button button-primary" onClick={() => openDialog('product')}><Plus size={16} />Добавить товар</button></div>
            <div className="content-panel table-panel">
              <div className="table-toolbar"><div><h2>Каталог товаров</h2><p>{products.length} позиций</p></div><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по названию или артикулу" aria-label="Поиск по товарам" /></label></div>
              {inventoryLoading ? <LoadingRows /> : filteredProducts.length ? <ProductTable products={filteredProducts} onEdit={(product) => openDialog('product', product)} /> : <EmptyTable title={search ? 'Ничего не найдено' : 'Каталог пока пуст'} text={search ? 'Попробуйте изменить запрос.' : 'Добавьте первую карточку товара, чтобы начать учёт.'} />}
            </div>
          </>}

          {activeTab === 'movements' && <>
            <div className="page-heading-row"><div><p className="eyebrow">УЧЁТ ЗАПАСОВ</p><h1>Приход и расход</h1><p className="page-subtitle">Каждая операция атомарно обновляет складской остаток.</p></div><button className="button button-primary" onClick={() => openDialog('movement')}><Plus size={16} />Новая операция</button></div>
            <div className="movement-intro content-panel"><div className="movement-symbol"><ArrowLeftRight size={20} /></div><div><h2>Проведите движение товара</h2><p>Приход увеличивает остаток, списание уменьшает его. Списание сверх фактического запаса не проводится.</p></div><button className="button button-primary" onClick={() => openDialog('movement')}>Оформить <ArrowRight size={15} /></button></div>
            <section className="content-panel table-panel"><div className="panel-heading"><div><h2>Текущие остатки</h2><p>Доступное количество для операций списания</p></div></div>{inventoryLoading ? <LoadingRows /> : <ProductTable products={products} onEdit={(product) => openDialog('product', product)} />}</section>
          </>}

          {activeTab === 'suppliers' && <>
            <div className="page-heading-row"><div><p className="eyebrow">КОНТРАГЕНТЫ</p><h1>Поставщики</h1><p className="page-subtitle">Справочник компаний и контактных данных.</p></div>{isAdmin && <button className="button button-primary" onClick={() => openDialog('supplier')}><Plus size={16} />Добавить поставщика</button>}</div>
            <div className="supplier-grid">
              {(supplierData?.suppliers ?? []).map((supplier) => <article className="supplier-card" key={supplier.id}><div className="supplier-card-top"><span className="supplier-icon"><Truck size={18} /></span><span className="supplier-caption">ПОСТАВЩИК</span></div><h2>{supplier.company_name}</h2><p className="supplier-contact">{supplier.contact_info}</p><div className="supplier-products"><span>Поставляет</span><div>{supplier.products?.length ? supplier.products.map((product) => <span className="tag" key={product}>{product}</span>) : <small>Товары не указаны</small>}</div></div></article>)}
              {!supplierData?.suppliers.length && <EmptyTable title="Справочник пока пуст" text={isAdmin ? 'Добавьте первого поставщика.' : 'Поставщики появятся здесь после заполнения справочника.'} />}
            </div>
          </>}

          {activeTab === 'history' && isAdmin && <>
            <div className="page-heading-row"><div><p className="eyebrow">АУДИТ СКЛАДА</p><h1>Журнал операций</h1><p className="page-subtitle">История движений товаров и сотрудников.</p></div><span className="period-chip"><Clock3 size={15} /> Последние записи</span></div>
            <div className="content-panel table-panel"><div className="table-toolbar"><div><h2>Все операции</h2><p>До 250 последних операций</p></div></div>{operationsError ? <EmptyTable title="Журнал недоступен" text={operationsError.message} /> : operationsLoading ? <LoadingRows /> : operationsData?.operations.length ? <OperationTable operations={operationsData.operations} /> : <EmptyTable title="Операций пока нет" text="После первого прихода или списания здесь появится запись." />}</div>
          </>}

          <footer className="page-footer"><span>РЕЗЕРВ / СКЛАДСКОЙ УЧЁТ</span><span>ДАННЫЕ ХРАНЯТСЯ В POSTGRESQL</span></footer>
        </div>
      </section>

      {dialog && <WorkspaceDialog kind={dialog} products={products} suppliers={suppliers} initialProduct={editingProduct} error={formError} saving={saving} onClose={() => { setDialog(null); setEditingProduct(undefined); setFormError('') }} onSubmit={submitForm} />}
    </main>
  )
}

function ProductTable({ products, onEdit }: { products: Product[]; onEdit: (product: Product) => void }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>Товар</th><th>Артикул</th><th>Остаток</th><th>Минимум</th><th>Статус</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>
    {products.map((product) => <tr key={product.id}><td><div className="product-name-cell"><span className="product-glyph"><Package size={16} /></span><span><strong>{product.name}</strong><small>Ед. изм.: {product.unit}</small></span></div></td><td><span className="article-text">{product.article}</span></td><td><strong className={product.is_deficit ? 'stock-number stock-low' : 'stock-number'}>{Number(product.current_stock).toLocaleString('ru-RU')} <small>{product.unit}</small></strong>{product.min_stock > 0 && <span className="stock-progress"><i style={{ width: `${Math.min(100, Number(product.current_stock) / Number(product.min_stock) * 100)}%` }} /></span>}</td><td>{Number(product.min_stock).toLocaleString('ru-RU')} <span className="muted-cell">{product.unit}</span></td><td><span className={`status-badge ${product.is_deficit ? 'status-low' : 'status-ok'}`}><i />{product.is_deficit ? 'Дефицит' : 'В норме'}</span></td><td><button className="table-action" onClick={() => onEdit(product)} aria-label={`Изменить ${product.name}`}>Изменить</button></td></tr>)}
  </tbody></table></div>
}

function OperationTable({ operations }: { operations: Operation[] }) {
  return <div className="table-scroll"><table className="data-table operation-table"><thead><tr><th>Операция</th><th>Товар</th><th>Количество</th><th>Поставщик</th><th>Сотрудник</th><th>Дата и время</th></tr></thead><tbody>
    {operations.map((operation) => <tr key={operation.id}><td><span className={`movement-type ${operation.operation_type}`}><i />{operation.operation_type === 'receipt' ? 'Приход' : 'Списание'}</span></td><td><div className="product-name-cell"><span><strong>{operation.product_name}</strong><small>{operation.article}</small></span></div></td><td><strong>{operation.operation_type === 'receipt' ? '+' : '−'}{Number(operation.quantity).toLocaleString('ru-RU')} {operation.unit}</strong></td><td>{operation.supplier_name ?? '—'}</td><td>{operation.user_name}</td><td>{formatDate(operation.created_at)}</td></tr>)}
  </tbody></table></div>
}

function LoadingRows() {
  return <div className="loading-rows" aria-label="Загрузка данных"><span /><span /><span /><span /></div>
}

function EmptyTable({ title, text }: { title: string; text: string }) {
  return <div className="empty-table"><span className="empty-icon"><Package size={18} /></span><strong>{title}</strong><p>{text}</p></div>
}
