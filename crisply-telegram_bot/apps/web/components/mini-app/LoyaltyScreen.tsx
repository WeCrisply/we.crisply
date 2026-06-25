'use client'
// =============================================================================
// Экран программы лояльности
// Грайнд-лестница, крошки, история транзакций, тиры
// =============================================================================

import { useEffect, useState } from 'react'
import type { User, Tier, CrumbTransaction } from '@/types'
import { LADDER_LEVEL_LABELS, LADDER_THRESHOLDS, TIER_LABELS, type LadderLevel, type TierName } from '@/types'

interface Props {
  user: User
  tiers: Tier[]
  initData: string
}

const LEVELS: LadderLevel[] = ['dough', 'oven', 'crust', 'crispy']

// Значки уровней
const LEVEL_ICONS: Record<LadderLevel, string> = {
  dough:  '🟤',
  oven:   '🔥',
  crust:  '✨',
  crispy: '🏆',
}

export default function LoyaltyScreen({ user, tiers, initData }: Props) {
  const [history, setHistory] = useState<CrumbTransaction[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/user/crumbs?initData=${encodeURIComponent(initData)}`)
        const data = await res.json()
        setHistory(data.transactions ?? [])
      } catch {
        // игнорируем ошибку загрузки истории
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [initData])

  const currentLevel = user.ladder_level as LadderLevel
  const levelIdx = LEVELS.indexOf(currentLevel)

  return (
    <div style={{ padding: '20px 16px 100px' }}>
      <div style={{ fontSize: 11, letterSpacing: 3, color: 'var(--gold)', fontWeight: 700, marginBottom: 20 }}>
        ПРОГРАММА ЛОЯЛЬНОСТИ
      </div>

      {/* Грайнд-лестница */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 14, color: 'var(--gold)', fontWeight: 700, marginBottom: 16 }}>
          Грайнд-лестница
        </div>
        {LEVELS.map((level, idx) => {
          const isActive = idx === levelIdx
          const isDone = idx < levelIdx
          const threshold = LADDER_THRESHOLDS[level]
          const nextThreshold = LEVELS[idx + 1] ? LADDER_THRESHOLDS[LEVELS[idx + 1]] : null

          return (
            <div key={level} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 0',
              borderBottom: idx < LEVELS.length - 1 ? '1px solid rgba(242,236,224,0.06)' : 'none',
              opacity: idx > levelIdx ? 0.4 : 1,
            }}>
              {/* Иконка */}
              <div style={{
                width: 40, height: 40,
                borderRadius: 10,
                background: isActive
                  ? 'linear-gradient(135deg, var(--gold), var(--caramel))'
                  : isDone
                    ? 'rgba(201,146,62,0.2)'
                    : 'rgba(242,236,224,0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                flexShrink: 0,
              }}>
                {LEVEL_ICONS[level]}
              </div>

              {/* Название и порог */}
              <div style={{ flex: 1 }}>
                <div style={{
                  fontWeight: isActive ? 800 : 600,
                  fontSize: isActive ? 16 : 14,
                  color: isActive ? 'var(--gold)' : 'var(--cream)',
                }}>
                  {LADDER_LEVEL_LABELS[level]}
                </div>
                <div style={{ fontSize: 12, color: 'rgba(242,236,224,0.5)', marginTop: 2 }}>
                  {nextThreshold
                    ? `${threshold} – ${nextThreshold - 1} крошек`
                    : `от ${threshold} крошек`}
                </div>

                {/* Прогресс-бар для активного уровня */}
                {isActive && nextThreshold && (
                  <div style={{ marginTop: 6 }}>
                    <div className="progress-bar">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${Math.min(100, ((user.crumbs_balance - threshold) / (nextThreshold - threshold)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div style={{ fontSize: 11, color: 'rgba(242,236,224,0.4)', marginTop: 4 }}>
                      {user.crumbs_balance}/{nextThreshold} крошек
                    </div>
                  </div>
                )}
              </div>

              {isDone && <div style={{ fontSize: 18 }}>✅</div>}
              {isActive && <div style={{ fontSize: 14, color: 'var(--gold)', fontWeight: 700 }}>← вы здесь</div>}
            </div>
          )
        })}
      </div>

      {/* Престижные тиры */}
      {tiers.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 14, color: 'var(--gold)', fontWeight: 700, marginBottom: 12 }}>
            Достижения
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {tiers.map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="tier-badge">{TIER_LABELS[t.tier_name as TierName]}</span>
                <span style={{ fontSize: 12, color: 'rgba(242,236,224,0.4)' }}>
                  {new Date(t.awarded_at).toLocaleDateString('ru-RU')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* История крошек */}
      <div className="card">
        <div style={{ fontSize: 14, color: 'var(--gold)', fontWeight: 700, marginBottom: 12 }}>
          История крошек
        </div>
        {loading && <div className="spinner" style={{ margin: '16px auto' }} />}
        {!loading && history.length === 0 && (
          <div style={{ color: 'rgba(242,236,224,0.4)', fontSize: 14 }}>
            Пока нет транзакций
          </div>
        )}
        {history.map(tx => (
          <div key={tx.id} style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '8px 0',
            borderBottom: '1px solid rgba(242,236,224,0.06)',
          }}>
            <div>
              <div style={{ fontSize: 14 }}>{translateReason(tx.reason)}</div>
              <div style={{ fontSize: 11, color: 'rgba(242,236,224,0.4)', marginTop: 2 }}>
                {new Date(tx.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
              </div>
            </div>
            <div style={{
              fontWeight: 700,
              fontSize: 16,
              color: tx.amount > 0 ? 'var(--gold)' : 'var(--caramel)',
            }}>
              {tx.amount > 0 ? '+' : ''}{tx.amount} ✦
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Переводим технический reason в русский текст
function translateReason(reason: string): string {
  const map: Record<string, string> = {
    order:             '🍪 Покупка',
    referral_new_user: '👥 Реферальный бонус (ты пришёл)',
    referral_invited:  '👥 Реферальный бонус (ты пригласил)',
    reward:            '🎁 Награда',
  }
  return map[reason] ?? reason
}
