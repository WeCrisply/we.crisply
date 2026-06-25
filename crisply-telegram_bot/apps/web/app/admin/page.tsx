'use client'
// =============================================================================
// Панель баристы — /admin
// Вход по паролю из env. Доступно: скан QR, управление заказами и дропами.
// =============================================================================

import { useState } from 'react'
import QRScanner, { GuestCard } from '@/components/admin/QRScanner'
import DropsManager from '@/components/admin/DropsManager'
import type { QRScanResult } from '@/types'

type Tab = 'scanner' | 'orders' | 'drops'

export default function AdminPage() {
  const [password, setPassword] = useState('')
  const [authed, setAuthed] = useState(false)
  const [authError, setAuthError] = useState('')
  const [tab, setTab] = useState<Tab>('scanner')
  const [scanResult, setScanResult] = useState<QRScanResult | null>(null)

  // Проверяем пароль на клиенте через пробный API-запрос
  const login = async () => {
    setAuthError('')
    const res = await fetch(`/api/admin/drops?adminPassword=${encodeURIComponent(password)}`)
    if (res.ok) {
      setAuthed(true)
    } else {
      setAuthError('Неверный пароль')
    }
  }

  if (!authed) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--espresso)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}>
        <div style={{ width: '100%', maxWidth: 380 }}>
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ fontSize: 12, letterSpacing: 4, color: 'var(--gold)', fontWeight: 700 }}>
              WE ARE
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: 2 }}>CRISPLY</div>
            <div style={{ fontSize: 14, color: 'rgba(242,236,224,0.4)', marginTop: 8 }}>
              Панель баристы
            </div>
          </div>

          <input
            type="password"
            placeholder="Пароль баристы"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && login()}
            style={{
              width: '100%',
              background: 'rgba(242,236,224,0.06)',
              border: '1px solid rgba(242,236,224,0.15)',
              borderRadius: 12,
              padding: '14px 16px',
              color: 'var(--cream)',
              fontSize: 16,
              marginBottom: 12,
              outline: 'none',
            }}
          />

          {authError && (
            <div style={{ color: 'var(--caramel)', fontSize: 13, marginBottom: 10, textAlign: 'center' }}>
              {authError}
            </div>
          )}

          <button className="btn-primary" onClick={login}>
            Войти
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--espresso)', paddingBottom: 80 }}>
      {/* Шапка */}
      <div style={{
        background: 'var(--espresso-light)',
        padding: '16px 20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid rgba(242,236,224,0.08)',
      }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: 3, color: 'var(--gold)' }}>CRISPLY</div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>Панель баристы</div>
        </div>
        <button
          onClick={() => setAuthed(false)}
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(242,236,224,0.4)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Выйти
        </button>
      </div>

      {/* Вкладки */}
      <div style={{ display: 'flex', background: 'var(--espresso-light)', borderBottom: '1px solid rgba(242,236,224,0.06)' }}>
        {([
          { id: 'scanner', label: '📷 Скан QR' },
          { id: 'orders',  label: '📋 Заказы' },
          { id: 'drops',   label: '🍪 Дропы' },
        ] as { id: Tab; label: string }[]).map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              borderBottom: tab === t.id ? '2px solid var(--gold)' : '2px solid transparent',
              color: tab === t.id ? 'var(--gold)' : 'rgba(242,236,224,0.45)',
              padding: '12px 4px',
              fontSize: 13,
              fontWeight: tab === t.id ? 700 : 400,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Контент */}
      <div style={{ padding: 20 }}>
        {tab === 'scanner' && (
          <div>
            <QRScanner
              adminPassword={password}
              onScanResult={result => setScanResult(result)}
            />
            {scanResult && (
              <GuestCard
                result={scanResult}
                adminPassword={password}
                onStatusChange={() => {}}
                onCrumbsAwarded={() => setScanResult(null)}
              />
            )}
          </div>
        )}

        {tab === 'orders' && (
          <OrdersTab adminPassword={password} />
        )}

        {tab === 'drops' && (
          <DropsManager adminPassword={password} />
        )}
      </div>
    </div>
  )
}

// Вкладка активных заказов
function OrdersTab({ adminPassword }: { adminPassword: string }) {
  const [orders, setOrders] = useState<unknown[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/orders?adminPassword=${encodeURIComponent(adminPassword)}`)
      const data = await res.json()
      setOrders(Array.isArray(data) ? data : [])
      setLoaded(true)
    } finally {
      setLoading(false)
    }
  }

  const changeStatus = async (orderId: string, status: string) => {
    await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, adminPassword }),
    })
    load()
  }

  if (!loaded) {
    return (
      <button className="btn-primary" onClick={load} disabled={loading}>
        {loading ? 'Загружаю...' : 'Загрузить заказы'}
      </button>
    )
  }

  const STATUS_ICONS: Record<string, string> = { dough: '🟤', oven: '🔥', crust: '✨', done: '✅' }
  const STATUS_NEXT: Record<string, string> = { dough: 'oven', oven: 'crust', crust: 'done', done: '' }
  const STATUS_LABELS: Record<string, string> = { dough: 'Тесто', oven: 'В печи', crust: 'Корочка', done: 'Готово' }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
          Активные заказы ({orders.length})
        </span>
        <button onClick={load} style={{ background: 'none', border: 'none', color: 'rgba(242,236,224,0.4)', cursor: 'pointer', fontSize: 13 }}>
          ↻ Обновить
        </button>
      </div>

      {orders.length === 0 && (
        <div style={{ color: 'rgba(242,236,224,0.4)', fontSize: 14 }}>Нет активных заказов</div>
      )}

      {orders.map((o: unknown) => {
        const order = o as {
          id: string
          batch_number: number | null
          status: string
          user: { first_name?: string; username?: string; telegram_id: string } | null
          drop: { flavor: string; batch_size: number } | null
        }
        const next = STATUS_NEXT[order.status]
        return (
          <div key={order.id} style={{
            background: 'rgba(242,236,224,0.04)',
            border: '1px solid rgba(242,236,224,0.08)',
            borderRadius: 10,
            padding: 14,
            marginBottom: 8,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                {STATUS_ICONS[order.status]} {order.drop?.flavor ?? 'Заказ'}{' '}
                <span style={{ color: 'var(--gold)' }}>
                  #{String(order.batch_number ?? 0).padStart(3, '0')}/{order.drop?.batch_size ?? '?'}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'rgba(242,236,224,0.4)', marginTop: 2 }}>
                {order.user?.first_name ?? order.user?.username ?? order.user?.telegram_id}
                {' · '}
                {STATUS_LABELS[order.status]}
              </div>
            </div>
            {next && (
              <button
                onClick={() => changeStatus(order.id, next)}
                style={{
                  background: 'var(--gold)',
                  color: 'var(--espresso)',
                  border: 'none',
                  borderRadius: 8,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                → {STATUS_LABELS[next]}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
