'use client'
// =============================================================================
// QR-экран: персональный QR для кассы
// Токен ротируется каждые 5 минут (обратный отсчёт показан гостю)
// =============================================================================

import { useEffect, useState, useCallback } from 'react'

interface Props {
  initData: string
}

export default function QRScreen({ initData }: Props) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [token, setToken] = useState<string>('')
  const [secondsLeft, setSecondsLeft] = useState(300)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Запрашиваем новый QR-токен с сервера и генерируем SVG
  const refreshQR = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/qr/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Ошибка генерации QR')

      setToken(data.token)
      setSecondsLeft(300)

      // Генерируем QR-код через библиотеку (динамический импорт)
      const QRCode = (await import('qrcode')).default
      const url = await QRCode.toDataURL(data.token, {
        width: 260,
        margin: 2,
        color: { dark: '#241E18', light: '#F2ECE0' },
        errorCorrectionLevel: 'H',
      })
      setQrDataUrl(url)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ошибка')
    } finally {
      setLoading(false)
    }
  }, [initData])

  // Первая загрузка
  useEffect(() => { refreshQR() }, [refreshQR])

  // Таймер TTL — обновляем QR каждые 5 минут
  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) {
          refreshQR()
          return 300
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [refreshQR])

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div style={{ padding: '24px 16px 100px', textAlign: 'center' }}>
      <div style={{ fontSize: 11, letterSpacing: 3, color: 'var(--gold)', fontWeight: 700, marginBottom: 8 }}>
        ТВОЙ QR-КОД
      </div>
      <div style={{ fontSize: 15, color: 'rgba(242,236,224,0.65)', marginBottom: 24 }}>
        Покажи баристе на кассе
      </div>

      {loading && <div className="spinner" />}

      {!loading && error && (
        <div style={{ color: 'var(--caramel)', marginBottom: 16 }}>{error}</div>
      )}

      {!loading && qrDataUrl && (
        <>
          {/* QR-изображение в рамке */}
          <div style={{
            display: 'inline-block',
            background: 'var(--cream)',
            borderRadius: 20,
            padding: 16,
            boxShadow: '0 8px 40px rgba(0,0,0,0.4)',
            marginBottom: 20,
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt="Персональный QR-код" width={230} height={230} />
            {/* Штамп CRISPLY поверх QR */}
            <div style={{
              marginTop: 8,
              color: 'var(--espresso)',
              fontWeight: 900,
              letterSpacing: 3,
              fontSize: 14,
            }}>
              CRISPLY
            </div>
          </div>

          {/* Таймер до обновления */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginBottom: 20,
          }}>
            {/* Кольцевой прогресс */}
            <svg width="32" height="32" viewBox="0 0 32 32">
              <circle cx="16" cy="16" r="13" fill="none" stroke="rgba(242,236,224,0.1)" strokeWidth="2.5" />
              <circle
                cx="16" cy="16" r="13"
                fill="none"
                stroke="var(--gold)"
                strokeWidth="2.5"
                strokeDasharray={`${2 * Math.PI * 13}`}
                strokeDashoffset={`${2 * Math.PI * 13 * (1 - secondsLeft / 300)}`}
                strokeLinecap="round"
                transform="rotate(-90 16 16)"
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>
            <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>
              {mm}:{ss}
            </span>
            <span style={{ color: 'rgba(242,236,224,0.5)', fontSize: 13 }}>до обновления</span>
          </div>

          <button className="btn-secondary" onClick={refreshQR}>
            ↻ Обновить сейчас
          </button>

          {/* Последние 8 символов токена для ручного ввода */}
          <div style={{ marginTop: 20, fontSize: 13, color: 'rgba(242,236,224,0.35)' }}>
            Ручной ввод: <span style={{ fontFamily: 'monospace', letterSpacing: 2 }}>
              ...{token.slice(-12)}
            </span>
          </div>
        </>
      )}
    </div>
  )
}
