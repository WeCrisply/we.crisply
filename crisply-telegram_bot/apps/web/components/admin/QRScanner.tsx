'use client'
// =============================================================================
// QR-сканер в панели баристы
// Поддерживает: (1) камеру браузера через jsQR, (2) ручной ввод токена
// =============================================================================

import { useRef, useState, useCallback } from 'react'
import type { QRScanResult } from '@/types'
import { ORDER_STATUS_LABELS, TIER_LABELS, type TierName } from '@/types'

interface Props {
  adminPassword: string
  onScanResult: (result: QRScanResult) => void
}

export default function QRScanner({ adminPassword, onScanResult }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  const [scanning, setScanning] = useState(false)
  const [manualToken, setManualToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Отправить токен на сервер для верификации
  const submitToken = useCallback(async (token: string) => {
    if (!token.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/qr/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim(), adminPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Ошибка скана')
      onScanResult(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ошибка')
    } finally {
      setLoading(false)
    }
  }, [adminPassword, onScanResult])

  // Запуск камеры и цикла распознавания
  const startCamera = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setScanning(true)
        scanLoop()
      }
    } catch {
      setError('Нет доступа к камере. Используй ручной ввод.')
    }
  }

  const stopCamera = () => {
    cancelAnimationFrame(animRef.current)
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop())
      videoRef.current.srcObject = null
    }
    setScanning(false)
  }

  // Цикл захвата кадров и декодирования QR
  const scanLoop = async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.readyState !== 4) {
      animRef.current = requestAnimationFrame(scanLoop)
      return
    }

    const ctx = canvas.getContext('2d')!
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

    // Динамический импорт jsQR (только в браузере)
    const jsQR = (await import('jsqr')).default
    const code = jsQR(imageData.data, imageData.width, imageData.height)

    if (code?.data) {
      stopCamera()
      await submitToken(code.data)
      return
    }

    animRef.current = requestAnimationFrame(scanLoop)
  }

  return (
    <div>
      {/* Камера */}
      <div style={{ position: 'relative', background: '#000', borderRadius: 12, overflow: 'hidden', marginBottom: 16, minHeight: scanning ? 240 : 0 }}>
        <video ref={videoRef} style={{ width: '100%', display: scanning ? 'block' : 'none' }} playsInline muted />
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        {scanning && (
          <div style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}>
            {/* Рамка-прицел */}
            <div style={{
              width: 200, height: 200,
              border: '2px solid var(--gold)',
              borderRadius: 12,
              boxShadow: '0 0 0 9999px rgba(0,0,0,0.5)',
            }} />
          </div>
        )}
      </div>

      {/* Кнопка камеры */}
      {!scanning ? (
        <button
          style={{
            background: 'var(--espresso-light)',
            color: 'var(--gold)',
            border: '1.5px solid var(--gold)',
            borderRadius: 10,
            padding: '12px 20px',
            width: '100%',
            fontSize: 15,
            fontWeight: 700,
            cursor: 'pointer',
            marginBottom: 12,
          }}
          onClick={startCamera}
        >
          📷 Открыть камеру
        </button>
      ) : (
        <button
          style={{
            background: 'rgba(201,146,62,0.15)',
            color: 'var(--caramel)',
            border: '1.5px solid var(--caramel)',
            borderRadius: 10,
            padding: '10px 20px',
            width: '100%',
            fontSize: 14,
            cursor: 'pointer',
            marginBottom: 12,
          }}
          onClick={stopCamera}
        >
          ✕ Остановить камеру
        </button>
      )}

      {/* Ручной ввод токена */}
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={manualToken}
          onChange={e => setManualToken(e.target.value)}
          placeholder="Ввести токен вручную..."
          style={{
            flex: 1,
            background: 'rgba(242,236,224,0.08)',
            border: '1px solid rgba(242,236,224,0.15)',
            borderRadius: 10,
            padding: '10px 14px',
            color: 'var(--cream)',
            fontSize: 13,
          }}
          onKeyDown={e => e.key === 'Enter' && submitToken(manualToken)}
        />
        <button
          onClick={() => submitToken(manualToken)}
          disabled={loading || !manualToken}
          style={{
            background: 'var(--gold)',
            color: 'var(--espresso)',
            border: 'none',
            borderRadius: 10,
            padding: '10px 16px',
            fontWeight: 700,
            cursor: 'pointer',
            opacity: loading || !manualToken ? 0.5 : 1,
          }}
        >
          {loading ? '...' : '→'}
        </button>
      </div>

      {error && (
        <div style={{ marginTop: 10, color: 'var(--caramel)', fontSize: 13 }}>
          ⚠ {error}
        </div>
      )}
    </div>
  )
}

// Компонент карточки гостя после успешного скана
export function GuestCard({
  result,
  adminPassword,
  onStatusChange,
  onCrumbsAwarded,
}: {
  result: QRScanResult
  adminPassword: string
  onStatusChange: () => void
  onCrumbsAwarded: () => void
}) {
  const { user, tiers, activeOrder } = result
  const [awardAmount, setAwardAmount] = useState(50)
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  const changeStatus = async (orderId: string, status: string) => {
    setLoading(true)
    setMsg('')
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setMsg(`✅ Статус изменён на «${ORDER_STATUS_LABELS[status as keyof typeof ORDER_STATUS_LABELS]}»`)
      onStatusChange()
    } catch (e: unknown) {
      setMsg(`⚠ ${e instanceof Error ? e.message : 'Ошибка'}`)
    } finally {
      setLoading(false)
    }
  }

  const awardCrumbs = async () => {
    setLoading(true)
    setMsg('')
    try {
      const res = await fetch('/api/admin/crumbs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          amount: awardAmount,
          reason: 'manual_barista',
          adminPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setMsg(`✅ Начислено ${awardAmount} крошек`)
      onCrumbsAwarded()
    } catch (e: unknown) {
      setMsg(`⚠ ${e instanceof Error ? e.message : 'Ошибка'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      background: 'rgba(242,236,224,0.05)',
      border: '1px solid rgba(217,164,65,0.3)',
      borderRadius: 14,
      padding: 20,
      marginTop: 16,
    }}>
      {/* Инфо о госте */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--cream)' }}>
          {user.first_name ?? user.username ?? `ID ${user.telegram_id}`}
        </div>
        {user.username && (
          <div style={{ color: 'rgba(242,236,224,0.5)', fontSize: 13 }}>@{user.username}</div>
        )}
        <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 14 }}>
          <div>
            <span style={{ color: 'rgba(242,236,224,0.5)' }}>Крошки: </span>
            <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{user.crumbs_balance}</span>
          </div>
          <div>
            <span style={{ color: 'rgba(242,236,224,0.5)' }}>Уровень: </span>
            <span style={{ color: 'var(--caramel)', fontWeight: 700 }}>{user.ladder_level}</span>
          </div>
        </div>
        {tiers.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
            {tiers.map(t => (
              <span key={t.id} className="tier-badge" style={{ fontSize: 11 }}>
                {TIER_LABELS[t.tier_name as TierName]}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Активный заказ */}
      {activeOrder && (
        <div style={{
          background: 'rgba(36,30,24,0.5)',
          borderRadius: 10,
          padding: 14,
          marginBottom: 16,
        }}>
          <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 700, marginBottom: 8 }}>
            Активный заказ #{String(activeOrder.batch_number ?? 0).padStart(3, '0')}
          </div>
          <div style={{ fontSize: 14, marginBottom: 12 }}>
            Статус: <strong>{ORDER_STATUS_LABELS[activeOrder.status]}</strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {(['dough', 'oven', 'crust', 'done'] as const).map(s => (
              <button
                key={s}
                onClick={() => changeStatus(activeOrder.id, s)}
                disabled={loading || activeOrder.status === s}
                style={{
                  background: activeOrder.status === s ? 'var(--gold)' : 'rgba(242,236,224,0.08)',
                  color: activeOrder.status === s ? 'var(--espresso)' : 'var(--cream)',
                  border: `1px solid ${activeOrder.status === s ? 'var(--gold)' : 'rgba(242,236,224,0.15)'}`,
                  borderRadius: 8,
                  padding: '8px 4px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: loading || activeOrder.status === s ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.5 : 1,
                }}
              >
                {ORDER_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Начисление крошек */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, color: 'rgba(242,236,224,0.6)', marginBottom: 8 }}>
          Начислить крошки вручную:
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="number"
            value={awardAmount}
            onChange={e => setAwardAmount(Number(e.target.value))}
            min={1}
            max={999}
            style={{
              flex: 1,
              background: 'rgba(242,236,224,0.08)',
              border: '1px solid rgba(242,236,224,0.15)',
              borderRadius: 8,
              padding: '8px 12px',
              color: 'var(--cream)',
              fontSize: 14,
            }}
          />
          <button
            onClick={awardCrumbs}
            disabled={loading}
            style={{
              background: 'var(--caramel)',
              color: 'var(--espresso)',
              border: 'none',
              borderRadius: 8,
              padding: '8px 14px',
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.5 : 1,
            }}
          >
            + Начислить
          </button>
        </div>
      </div>

      {msg && (
        <div style={{
          padding: '8px 12px',
          borderRadius: 8,
          background: msg.startsWith('✅') ? 'rgba(217,164,65,0.1)' : 'rgba(201,146,62,0.1)',
          fontSize: 13,
          color: msg.startsWith('✅') ? 'var(--gold)' : 'var(--caramel)',
        }}>
          {msg}
        </div>
      )}
    </div>
  )
}
