'use client'

import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Boxes, LockKeyhole, Warehouse } from 'lucide-react'
import { signIn, signUp } from '@/lib/auth-client'

export function SignInScreen() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const name = String(values.get('name') ?? '').trim()
    const email = String(values.get('email') ?? '').trim()
    const password = String(values.get('password') ?? '')
    setError('')
    setPending(true)

    try {
      const result = mode === 'sign-in'
        ? await signIn.email({ email, password })
        : await signUp.email({ name, email, password })
      if (result.error) setError('Не удалось войти. Проверьте данные и подключение к базе.')
      else window.location.reload()
    } catch {
      setError('Не удалось связаться с сервером склада. Проверьте, что приложение запущено в сети PostgreSQL.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-story" aria-label="Складской учёт">
        <a className="brand-lockup" href="#home" aria-label="Склад — главная">
          <span className="brand-mark"><Warehouse size={19} strokeWidth={1.8} /></span>
          <span>РЕЗЕРВ<span className="brand-dot">.</span></span>
        </a>
        <div className="auth-story-copy">
          <p className="eyebrow">СКЛАДСКИЕ ОПЕРАЦИИ</p>
          <h1>Весь склад.<br /><span>Под контролем.</span></h1>
          <p className="auth-description">Остатки, движение товаров и поставщики — в одной рабочей системе.</p>
        </div>
        <div className="auth-footnote"><span className="status-light" /> Подключение к внутренней базе данных</div>
        <div className="auth-grid-mark" aria-hidden="true"><Boxes size={170} strokeWidth={0.7} /></div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="mobile-brand brand-lockup">
            <span className="brand-mark"><Warehouse size={18} strokeWidth={1.8} /></span>
            <span>РЕЗЕРВ<span className="brand-dot">.</span></span>
          </div>
          <div className="auth-heading">
            <span className="auth-icon"><LockKeyhole size={18} /></span>
            <p className="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</p>
            <h2>{mode === 'sign-in' ? 'Вход в систему' : 'Создать аккаунт'}</h2>
            <p>{mode === 'sign-in' ? 'Введите учётные данные сотрудника.' : 'Новый аккаунт получит роль кладовщика.'}</p>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {mode === 'sign-up' && (
              <label className="field-label">Имя сотрудника
                <input autoComplete="name" name="name" placeholder="Например, Алексей Иванов" required maxLength={120} />
              </label>
            )}
            <label className="field-label">Рабочая почта
              <input autoComplete="email" name="email" type="email" placeholder="name@company.ru" required maxLength={254} />
            </label>
            <label className="field-label">Пароль
              <input autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} name="password" type="password" placeholder="Не менее 8 символов" required minLength={8} maxLength={128} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary auth-submit" type="submit" disabled={pending}>
              {pending ? 'Подождите…' : mode === 'sign-in' ? 'Войти в систему' : 'Создать аккаунт'}
              <ArrowUpRight size={17} />
            </button>
          </form>
          <p className="auth-switch">
            {mode === 'sign-in' ? 'Впервые в системе?' : 'Уже есть аккаунт?'}{' '}
            <button type="button" onClick={() => { setError(''); setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in') }}>
              {mode === 'sign-in' ? 'Создать аккаунт' : 'Вернуться ко входу'}
            </button>
          </p>
          <p className="auth-security">Доступ защищён. Учётные данные хранятся только в базе склада.</p>
        </div>
      </section>
    </main>
  )
}
