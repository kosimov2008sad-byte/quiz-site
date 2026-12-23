import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { findByPin } from '../data'
import { useStore } from '../store'

function Brand() {
  return (
    <Link to="/" className="brand">
      <i aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M1 10V2h3.2c1.7 0 2.7.8 2.7 2.1S5.9 6.2 4.2 6.2H3.4V10H1Zm2.4-5.1h.7c.6 0 1-.3 1-.8s-.4-.8-1-.8h-.7v1.6ZM8.2 10 9.6 2h1.7L12.6 10H10.8l-.2-1.2H8.8L8.6 10H8.2Z" fill="white" />
        </svg>
      </i>
      VR CONCEPT
    </Link>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap" style={{ display: 'block' }}>
        <div className="spread">
          <strong>VR CONCEPT</strong>
          <div className="foot-links">
            <Link to="/help">Помощь</Link>
            <Link to="/privacy">Конфиденциальность</Link>
            <Link to="/rules">Правила</Link>
          </div>
        </div>
        <div className="copy">© 2026 VR Concept. Знания объединяют. Участие бесплатно.</div>
      </div>
    </footer>
  )
}

export function PinDialog() {
  const { pinOpen, closePin, user } = useStore()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  if (!pinOpen) return null

  function submit(e) {
    e.preventDefault()
    const event = findByPin(pin)
    if (!event) {
      setError('PIN не найден. Нужны 6 цифр с экрана ведущего.')
      return
    }
    closePin()
    setPin('')
    setError('')
    if (!user) {
      navigate(`/auth?mode=login&next=/room/${event.id}&pin=${event.pin}`)
      return
    }
    navigate(`/room/${event.id}`)
  }

  return (
    <div className="modal-back" onClick={closePin}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="spread">
          <h2 className="h2" style={{ fontSize: 28 }}>Войти по PIN</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={closePin}>Закрыть</button>
        </div>
        <p className="muted">Введите 6 цифр от ведущего — и вы в комнате мероприятия.</p>
        <input
          className="input"
          inputMode="numeric"
          maxLength={6}
          placeholder="PIN из 6 цифр"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          aria-label="PIN из 6 цифр"
        />
        {error && <p className="error">{error}</p>}
        <button className="btn btn-teal btn-block" style={{ marginTop: 12 }} type="submit">Войти в игру →</button>
      </form>
    </div>
  )
}

export default function Shell() {
  const { user, openPin, toast } = useStore()
  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Brand />
          <nav className="nav">
            <NavLink to="/" end>Мероприятия</NavLink>
            <NavLink to="/how">Как играть</NavLink>
            <NavLink to="/help">Помощь</NavLink>
          </nav>
          <div className="header-actions">
            {user ? (
              <Link to="/cabinet" className="nick">{user.nickname}</Link>
            ) : (
              <Link to="/auth?mode=login">Войти</Link>
            )}
            <button className="btn btn-teal btn-sm" onClick={openPin}>Войти по PIN</button>
          </div>
        </div>
      </header>
      <Outlet />
      <Footer />
      <PinDialog />
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}

export function AuthorShell() {
  const { user, toast } = useStore()
  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Brand />
          <nav className="nav">
            <NavLink to="/author" end>Обзор</NavLink>
            <NavLink to="/">Мероприятия</NavLink>
            <NavLink to="/author/quizzes">Мои квизы</NavLink>
            <NavLink to="/author/templates">Шаблоны</NavLink>
          </nav>
          <div className="header-actions">
            <span className="nick">{user ? `${user.name} · Автор` : 'Гость'}</span>
            <Link to="/cabinet" className="btn btn-ghost btn-sm">Кабинет участника</Link>
          </div>
        </div>
      </header>
      <Outlet />
      <Footer />
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
