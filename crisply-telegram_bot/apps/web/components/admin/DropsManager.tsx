'use client'
// =============================================================================
// Управление дропами в панели баристы
// Создание, активация/деактивация
// =============================================================================

import { useCallback, useEffect, useState } from 'react'
import type { Drop } from '@/types'

interface Props {
  adminPassword: string
}

export default function DropsManager({ adminPassword }: Props) {
  const [drops, setDrops] = useState<Drop[]>([])
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [showForm, setShowForm] = useState(false)

  // Форма нового дропа
  const [form, setForm] = useState({
    flavor: '',
    description: '',
    batch_size: 50,
    ends_at: '',
  })

  const loadDrops = useCallback(async () => {
    setLoading(true)
    try {
      // Загружаем все дропы (для admin — через прямой запрос с паролем)
      const res = await fetch('/api/drops')
      const active = await res.json()

      // Плюс неактивные — временно через отдельный эндпоинт
      const resAll = await fetch(`/api/admin/drops?adminPassword=${adminPassword}`)
      const all = resAll.ok ? await resAll.json() : active
      setDrops(all)
    } catch {
      setDrops([])
    } finally {
      setLoading(false)
    }
  }, [adminPassword])

  useEffect(() => { loadDrops() }, [loadDrops])

  const toggleActive = async (drop: Drop) => {
    setMsg('')
    const res = await fetch(`/api/drops/${drop.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !drop.is_active, adminPassword }),
    })
    const data = await res.json()
    if (!res.ok) { setMsg(`⚠ ${data.error}`); return }
    setMsg(`✅ Дроп «${drop.flavor}» ${!drop.is_active ? 'активирован' : 'деактивирован'}`)
    loadDrops()
  }

  const createDrop = async () => {
    if (!form.flavor) { setMsg('⚠ Укажи вкус'); return }
    const res = await fetch('/api/drops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, adminPassword }),
    })
    const data = await res.json()
    if (!res.ok) { setMsg(`⚠ ${data.error}`); return }
    setMsg(`✅ Дроп «${data.flavor}» создан`)
    setShowForm(false)
    setForm({ flavor: '', description: '', batch_size: 50, ends_at: '' })
    loadDrops()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontWeight: 700, color: 'var(--gold)' }}>Дропы</span>
        <button
          onClick={() => setShowForm(f => !f)}
          style={{
            background: 'var(--gold)',
            color: 'var(--espresso)',
            border: 'none',
            borderRadius: 8,
            padding: '6px 14px',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          {showForm ? 'Отмена' : '+ Новый дроп'}
        </button>
      </div>

      {/* Форма создания */}
      {showForm && (
        <div style={{
          background: 'rgba(242,236,224,0.04)',
          border: '1px solid rgba(217,164,65,0.2)',
          borderRadius: 12,
          padding: 16,
          marginBottom: 14,
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              placeholder="Вкус (напр. Матча × Юзу)"
              value={form.flavor}
              onChange={e => setForm(f => ({ ...f, flavor: e.target.value }))}
              style={inputStyle}
            />
            <textarea
              placeholder="Описание (необязательно)"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={2}
              style={{ ...inputStyle, resize: 'none' }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: 'rgba(242,236,224,0.5)', display: 'block', marginBottom: 4 }}>
                  Размер партии
                </label>
                <input
                  type="number"
                  value={form.batch_size}
                  min={1}
                  onChange={e => setForm(f => ({ ...f, batch_size: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: 'rgba(242,236,224,0.5)', display: 'block', marginBottom: 4 }}>
                  Конец дропа
                </label>
                <input
                  type="datetime-local"
                  value={form.ends_at}
                  onChange={e => setForm(f => ({ ...f, ends_at: e.target.value }))}
                  style={inputStyle}
                />
              </div>
            </div>
            <button
              onClick={createDrop}
              style={{
                background: 'var(--gold)',
                color: 'var(--espresso)',
                border: 'none',
                borderRadius: 8,
                padding: '10px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Создать дроп
            </button>
          </div>
        </div>
      )}

      {msg && (
        <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(217,164,65,0.1)', color: 'var(--gold)', fontSize: 13, marginBottom: 12 }}>
          {msg}
        </div>
      )}

      {/* Список дропов */}
      {loading && <div style={{ color: 'rgba(242,236,224,0.4)', fontSize: 14 }}>Загрузка...</div>}
      {drops.map(drop => (
        <div key={drop.id} style={{
          background: 'rgba(242,236,224,0.04)',
          border: `1px solid ${drop.is_active ? 'rgba(217,164,65,0.4)' : 'rgba(242,236,224,0.1)'}`,
          borderRadius: 10,
          padding: 14,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: drop.is_active ? 'var(--gold)' : 'var(--cream)' }}>
              {drop.flavor}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(242,236,224,0.4)', marginTop: 2 }}>
              {drop.batch_counter}/{drop.batch_size} партий
              {drop.ends_at && ` · до ${new Date(drop.ends_at).toLocaleDateString('ru-RU')}`}
            </div>
          </div>
          <button
            onClick={() => toggleActive(drop)}
            style={{
              background: drop.is_active ? 'rgba(201,146,62,0.2)' : 'rgba(217,164,65,0.15)',
              color: drop.is_active ? 'var(--caramel)' : 'var(--gold)',
              border: 'none',
              borderRadius: 8,
              padding: '6px 12px',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {drop.is_active ? 'Деактивировать' : 'Активировать'}
          </button>
        </div>
      ))}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'rgba(242,236,224,0.06)',
  border: '1px solid rgba(242,236,224,0.12)',
  borderRadius: 8,
  padding: '9px 12px',
  color: 'var(--cream)',
  fontSize: 14,
}
