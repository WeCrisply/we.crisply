'use client'
// =============================================================================
// Главная страница Mini App (Telegram WebApp)
// Управляет авторизацией через initData и переключением экранов
// =============================================================================

import { useEffect, useState } from 'react'
import HomeScreen from '@/components/mini-app/HomeScreen'
import QRScreen from '@/components/mini-app/QRScreen'
import StatusTracker from '@/components/mini-app/StatusTracker'
import LoyaltyScreen from '@/components/mini-app/LoyaltyScreen'
import type { User, Drop, Order, Tier } from '@/types'

type Screen = 'home' | 'qr' | 'status' | 'loyalty'

interface AppData {
  user: User
  tiers: Tier[]
  recentOrders: Order[]
  activeDrop: Drop | null
}

// Иконки навигации
const NAV_ITEMS: { id: Screen; icon: string; label: string }[] = [
  { id: 'home',    icon: '☕',  label: 'Главная' },
  { id: 'qr',     icon: '▦',   label: 'QR-код' },
  { id: 'status', icon: '🔥',  label: 'Статус' },
  { id: 'loyalty',icon: '✦',   label: 'Крошки' },
]

export default function MiniApp() {
  const [screen, setScreen] = useState<Screen>('home')
  const [initData, setInitData] = useState<string>('')
  const [appData, setAppData] = useState<AppData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    // Получаем initData от Telegram WebApp SDK
    const tg = (window as typeof window & { Telegram?: { WebApp?: { initData: string; expand: () => void; ready: () => void } } }).Telegram?.WebApp
    if (tg) {
      tg.expand()
      tg.ready()
    }

    const raw = tg?.initData ?? ''
    setInitData(raw)

    // Загружаем данные пользователя
    const load = async () => {
      try {
        const params = raw ? `?initData=${encodeURIComponent(raw)}` : ''
        const res = await fetch(`/api/user${params}`)
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error ?? 'Ошибка загрузки данных')
        }
        const data = await res.json()
        setAppData(data)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Не удалось загрузить данные')
      } finally {
        setLoading(false)
      }
    }

    // В dev-режиме без initData — показываем заглушку
    if (!raw && process.env.NODE_ENV === 'development') {
      setLoading(false)
      setError('Откройте Mini App через Telegram для полной функциональности')
      return
    }

    load()
  }, [])

  // Создание заказа из HomeScreen
  const handleOrderClick = async (dropId: string) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, dropId }),
      })
      if (!res.ok) {
        const err = await res.json()
        alert(err.error ?? 'Ошибка заказа')
        return
      }
      const order = await res.json()
      setAppData(prev => prev ? {
        ...prev,
        recentOrders: [order, ...prev.recentOrders],
      } : prev)
      setScreen('status')
    } catch {
      alert('Ошибка создания заказа')
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ fontSize: 36, marginBottom: 16 }}>🍪</div>
        <div className="spinner" />
        <div style={{ color: 'rgba(242,236,224,0.5)', fontSize: 14, marginTop: 16 }}>WE ARE CRISPLY</div>
      </div>
    )
  }

  if (error || !appData) {
    return (
      <div style={{ padding: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 36, marginBottom: 16 }}>☕</div>
        <div style={{ color: 'var(--caramel)', marginBottom: 8 }}>{error || 'Ошибка загрузки'}</div>
        <div style={{ fontSize: 13, color: 'rgba(242,236,224,0.4)' }}>
          Открой это приложение через Telegram-бота CRISPLY
        </div>
        <button
          className="btn-secondary"
          style={{ marginTop: 20, width: 'auto', padding: '10px 24px' }}
          onClick={() => window.location.reload()}
        >
          Попробовать снова
        </button>
      </div>
    )
  }

  const { user, tiers, recentOrders, activeDrop } = appData

  return (
    <div style={{ minHeight: '100vh', background: 'var(--espresso)' }}>
      {/* Основной контент */}
      <main style={{ paddingBottom: 70 }}>
        {screen === 'home' && (
          <HomeScreen
            user={user}
            tiers={tiers}
            activeDrop={activeDrop}
            recentOrders={recentOrders}
            onOrderClick={handleOrderClick}
          />
        )}
        {screen === 'qr' && (
          <QRScreen initData={initData} />
        )}
        {screen === 'status' && (
          <StatusTracker userId={user.id} initialOrders={recentOrders} />
        )}
        {screen === 'loyalty' && (
          <LoyaltyScreen user={user} tiers={tiers} initData={initData} />
        )}
      </main>

      {/* Нижняя навигация */}
      <nav className="bottom-nav">
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            className={screen === item.id ? 'active' : ''}
            onClick={() => setScreen(item.id)}
          >
            <span className="icon">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
