'use client'
// =============================================================================
// Главный экран Mini App
// Показывает: баланс крошек, уровень лестницы, активный дроп с таймером
// =============================================================================

import { useEffect, useState } from 'react'
import type { User, Drop, Order, Tier } from '@/types'
import { LADDER_LEVEL_LABELS, LADDER_THRESHOLDS, TIER_LABELS, type LadderLevel, type TierName } from '@/types'

interface Props {
  user: User
  tiers: Tier[]
  activeDrop: Drop | null
  recentOrders: Order[]
  onOrderClick: (dropId: string) => void
}

export default function HomeScreen({ user, tiers, activeDrop, recentOrders, onOrderClick }: Props) {
  const [timeLeft, setTimeLeft] = useState('')

  // Таймер до конца активного дропа
  useEffect(() => {
    if (!activeDrop?.ends_at) return
    const update = () => setTimeLeft(formatTimeLeft(new Date(activeDrop.ends_at!)))
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [activeDrop?.ends_at])

  const level = user.ladder_level as LadderLevel
  const levels: LadderLevel[] = ['dough', 'oven', 'crust', 'crispy']
  const levelIdx = levels.indexOf(level)

  // Прогресс до следующего уровня
  const nextLevel = levels[levelIdx + 1] as LadderLevel | undefined
  const currentThreshold = LADDER_THRESHOLDS[level]
  const nextThreshold = nextLevel ? LADDER_THRESHOLDS[nextLevel] : currentThreshold
  const progress = nextLevel
    ? Math.min(100, ((user.crumbs_balance - currentThreshold) / (nextThreshold - currentThreshold)) * 100)
    : 100

  // Последний активный заказ
  const activeOrder = recentOrders.find(o => o.status !== 'done')

  return (
    <div style={{ padding: '20px 16px 100px' }}>
      {/* Лого */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{
          fontSize: 13,
          letterSpacing: 4,
          color: 'var(--gold)',
          fontWeight: 700,
          marginBottom: 2,
        }}>
          WE ARE
        </div>
        <div style={{
          fontSize: 32,
          fontWeight: 900,
          letterSpacing: 3,
          color: 'var(--cream)',
        }}>
          CRISPLY
        </div>
      </div>

      {/* Карточка: баланс + уровень */}
      <div className="card-gold" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Крошки</div>
            <div style={{ fontSize: 42, fontWeight: 900, lineHeight: 1 }}>
              {user.crumbs_balance}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Уровень</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {LADDER_LEVEL_LABELS[level]}
            </div>
          </div>
        </div>

        {/* Прогресс до следующего уровня */}
        {nextLevel && (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, opacity: 0.7 }}>
              <span>{user.crumbs_balance} крошек</span>
              <span>До «{LADDER_LEVEL_LABELS[nextLevel]}»: {nextThreshold - user.crumbs_balance}</span>
            </div>
            <div className="progress-bar" style={{ background: 'rgba(36, 30, 24, 0.25)' }}>
              <div className="progress-bar-fill" style={{
                width: `${progress}%`,
                background: 'rgba(36, 30, 24, 0.5)',
              }} />
            </div>
          </div>
        )}
        {!nextLevel && (
          <div style={{ marginTop: 12, fontSize: 13, opacity: 0.8 }}>
            ✨ Ты на вершине грайнд-лестницы
          </div>
        )}
      </div>

      {/* Тиры */}
      {tiers.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {tiers.map(t => (
              <span key={t.id} className="tier-badge">
                {TIER_LABELS[t.tier_name as TierName]}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Активный дроп */}
      {activeDrop && (
        <div className="card">
          <div style={{ fontSize: 11, color: 'var(--gold)', letterSpacing: 2, marginBottom: 8, fontWeight: 700 }}>
            АКТИВНЫЙ ДРОП
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>
            {activeDrop.flavor}
          </div>
          {activeDrop.description && (
            <div style={{ fontSize: 13, color: 'rgba(242,236,224,0.65)', marginBottom: 12 }}>
              {activeDrop.description}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, fontSize: 13 }}>
            <div>
              <span className="text-muted">Партия: </span>
              <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
                {activeDrop.batch_counter}/{activeDrop.batch_size}
              </span>
            </div>
            {timeLeft && (
              <div>
                <span className="text-muted">Осталось: </span>
                <span style={{ color: 'var(--caramel)', fontWeight: 700 }}>{timeLeft}</span>
              </div>
            )}
          </div>

          {!activeOrder ? (
            <button
              className="btn-primary"
              onClick={() => onOrderClick(activeDrop.id)}
              disabled={activeDrop.batch_counter >= activeDrop.batch_size}
            >
              {activeDrop.batch_counter >= activeDrop.batch_size
                ? 'Партия закончилась'
                : '🛒 Получить номер партии'}
            </button>
          ) : (
            <div style={{
              background: 'rgba(217,164,65,0.1)',
              border: '1px solid var(--gold)',
              borderRadius: 10,
              padding: '10px 14px',
              fontSize: 14,
              color: 'var(--gold)',
            }}>
              У тебя уже есть заказ #{String(activeOrder.batch_number ?? 0).padStart(3, '0')}/{activeDrop.batch_size}
            </div>
          )}
        </div>
      )}

      {/* Рефер-ссылка */}
      <div className="card" style={{ marginTop: 4 }}>
        <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 700, marginBottom: 6 }}>
          Приведи друга — получите по 30 крошек
        </div>
        <div style={{
          background: 'rgba(242,236,224,0.06)',
          borderRadius: 8,
          padding: '8px 12px',
          fontSize: 13,
          fontFamily: 'monospace',
          color: 'var(--cream-dim)',
        }}>
          {typeof window !== 'undefined'
            ? `https://t.me/${process.env.NEXT_PUBLIC_BOT_USERNAME ?? 'CrispBot'}?start=${user.referral_code}`
            : '...'}
        </div>
        <button
          className="btn-secondary"
          style={{ marginTop: 10 }}
          onClick={() => {
            const link = `https://t.me/${process.env.NEXT_PUBLIC_BOT_USERNAME ?? 'CrispBot'}?start=${user.referral_code}`
            if (navigator.share) {
              navigator.share({ text: `Попробуй CRISPLY 🍪`, url: link })
            } else {
              navigator.clipboard.writeText(link)
              alert('Ссылка скопирована!')
            }
          }}
        >
          Поделиться ссылкой
        </button>
      </div>
    </div>
  )
}

// Форматирует оставшееся время (обратный отсчёт)
function formatTimeLeft(date: Date): string {
  const diff = date.getTime() - Date.now()
  if (diff <= 0) return 'Закончился'
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  if (h >= 24) return `${Math.floor(h / 24)}д ${h % 24}ч`
  if (h > 0) return `${h}ч ${m}м`
  return `${m}м ${s}с`
}
