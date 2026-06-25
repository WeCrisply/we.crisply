'use client'
// =============================================================================
// Live-трекер статуса приготовления (par-bake)
// Статусы в реальном времени через Supabase Realtime
// Цифровой сертификат партии при наличии batch_number
// =============================================================================

import { useEffect, useState } from 'react'
import { supabaseAnon } from '@/lib/supabase'
import type { Order, Drop, OrderStatus } from '@/types'
import { ORDER_STATUS_LABELS } from '@/types'

interface Props {
  userId: string         // внутренний UUID пользователя
  initialOrders: Order[]
}

// Порядок шагов
const STEPS: OrderStatus[] = ['dough', 'oven', 'crust', 'done']

// Описания шагов (расширенные)
const STEP_DESCRIPTIONS: Record<OrderStatus, string> = {
  dough:  'Тесто замешано. Ждём своей очереди в партии.',
  oven:   'Печенье в духовке. Температура 185°C, конвекция.',
  crust:  '~90 секунд идеальной корочки. Успей забрать.',
  done:   'Готово! Хрустит и ждёт тебя.',
}

export default function StatusTracker({ userId, initialOrders }: Props) {
  const [orders, setOrders] = useState<Order[]>(initialOrders)

  // Подписываемся на Realtime-обновления заказов пользователя
  useEffect(() => {
    const channel = supabaseAnon
      .channel(`orders:user:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          // Обновляем локальный стейт при изменении статуса в БД
          setOrders(prev =>
            prev.map(o => o.id === payload.new.id ? { ...o, ...(payload.new as Order) } : o)
          )
        }
      )
      .subscribe()

    return () => { supabaseAnon.removeChannel(channel) }
  }, [userId])

  // Показываем только незавершённые + последние завершённые
  const visibleOrders = orders
    .filter(o => o.status !== 'done' || orders.indexOf(o) < 3)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  if (visibleOrders.length === 0) {
    return (
      <div style={{ padding: '40px 16px 100px', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🍪</div>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Заказов пока нет</div>
        <div style={{ color: 'rgba(242,236,224,0.5)', fontSize: 14 }}>
          Закажи печенье на главном экране — и следи за процессом здесь.
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px 16px 100px' }}>
      <div style={{ fontSize: 11, letterSpacing: 3, color: 'var(--gold)', fontWeight: 700, marginBottom: 20 }}>
        СТАТУС ПРИГОТОВЛЕНИЯ
      </div>

      {visibleOrders.map(order => (
        <OrderCard key={order.id} order={order} />
      ))}
    </div>
  )
}

function OrderCard({ order }: { order: Order & { drop?: Drop } }) {
  const drop = order.drop
  const stepIdx = STEPS.indexOf(order.status)
  const batchLabel = order.batch_number
    ? `#${String(order.batch_number).padStart(3, '0')}${drop ? `/${drop.batch_size}` : ''}`
    : ''

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      {/* Заголовок */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17 }}>
            {drop?.flavor ?? 'Заказ'}
          </div>
          {batchLabel && (
            <div style={{ color: 'var(--gold)', fontSize: 13, fontWeight: 700, marginTop: 2 }}>
              Партия {batchLabel}
            </div>
          )}
        </div>
        <div style={{
          background: order.status === 'done' ? 'rgba(201,146,62,0.2)' : 'rgba(217,164,65,0.15)',
          color: order.status === 'done' ? 'var(--caramel)' : 'var(--gold)',
          borderRadius: 8,
          padding: '4px 10px',
          fontSize: 13,
          fontWeight: 700,
        }}>
          {ORDER_STATUS_LABELS[order.status]}
        </div>
      </div>

      {/* Шаги приготовления */}
      <div style={{ borderLeft: '2px solid rgba(242,236,224,0.1)', paddingLeft: 16, marginLeft: 6 }}>
        {STEPS.map((step, idx) => {
          const isActive = idx === stepIdx
          const isDone = idx < stepIdx
          return (
            <div key={step} className="status-step" style={{ opacity: idx > stepIdx ? 0.3 : 1 }}>
              <div
                className={`status-dot ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
                style={{ marginLeft: -22 }}
              />
              <div>
                <div style={{ fontWeight: isActive ? 700 : 400, fontSize: 14 }}>
                  {ORDER_STATUS_LABELS[step]}
                </div>
                {isActive && (
                  <div style={{ fontSize: 12, color: 'rgba(242,236,224,0.55)', marginTop: 2 }}>
                    {STEP_DESCRIPTIONS[step]}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Цифровой сертификат партии (показываем только при готовности) */}
      {order.status === 'done' && order.batch_number && drop && (
        <BatchCertificate order={order} drop={drop} />
      )}
    </div>
  )
}

function BatchCertificate({ order, drop }: { order: Order; drop: Drop }) {
  const isFirstCrust = (order.batch_number ?? 0) <= 10
  const isFinalBatch = order.batch_number === drop.batch_size

  return (
    <div style={{
      marginTop: 16,
      background: 'linear-gradient(135deg, #241E18 0%, #3D3328 100%)',
      border: '1px solid var(--gold)',
      borderRadius: 12,
      padding: 16,
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Декоративная линия */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, right: 0,
        height: 3,
        background: 'linear-gradient(90deg, var(--gold), var(--caramel))',
      }} />

      <div style={{ fontSize: 10, letterSpacing: 3, color: 'var(--gold)', marginBottom: 10, fontWeight: 700 }}>
        ЦИФРОВОЙ СЕРТИФИКАТ ПАРТИИ
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--gold)' }}>
            #{String(order.batch_number).padStart(3, '0')}
          </div>
          <div style={{ fontSize: 11, color: 'rgba(242,236,224,0.5)', marginTop: 2 }}>
            из {drop.batch_size}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{drop.flavor}</div>
          <div style={{ fontSize: 12, color: 'rgba(242,236,224,0.5)', marginTop: 4 }}>
            {new Date(order.created_at).toLocaleDateString('ru-RU', {
              day: 'numeric', month: 'long', year: 'numeric'
            })}
          </div>
        </div>
      </div>

      {/* Специальные бейджи */}
      <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {isFirstCrust && (
          <span className="tier-badge">🥇 Первая корочка</span>
        )}
        {isFinalBatch && (
          <span className="tier-badge" style={{ borderColor: 'var(--caramel)', color: 'var(--caramel)' }}>
            🔚 Финал партии
          </span>
        )}
        <span style={{
          fontSize: 10,
          color: 'rgba(242,236,224,0.3)',
          letterSpacing: 1,
          alignSelf: 'center',
          marginLeft: 'auto',
        }}>
          WE ARE CRISPLY
        </span>
      </div>
    </div>
  )
}
