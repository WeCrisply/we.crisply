// =============================================================================
// QR-токены: генерация, подпись HMAC, верификация
// Токен — короткая строка вида "<userId>.<timestamp>.<hmac8>"
// Хранится в таблице qr_tokens с TTL 5 минут; после скана — аннулируется.
// =============================================================================

import crypto from 'crypto'
import { supabaseAdmin } from './supabase'
import type { QRPayload } from '@/types'

const QR_SECRET = process.env.QR_TOKEN_SECRET!
const TOKEN_TTL_SECONDS = 5 * 60 // 5 минут

// Создаём подпись HMAC-SHA256 (первые 16 символов hex — достаточно для короткого токена)
function signToken(userId: string, ts: number): string {
  return crypto
    .createHmac('sha256', QR_SECRET)
    .update(`${userId}:${ts}`)
    .digest('hex')
    .slice(0, 16)
}

// -----------------------------------------------------------------------------
// Выпустить новый QR-токен для пользователя
// Удаляет старые токены пользователя, создаёт новый.
// -----------------------------------------------------------------------------
export async function issueQRToken(userId: string): Promise<string> {
  const ts = Math.floor(Date.now() / 1000)
  const sig = signToken(userId, ts)
  const tokenStr = `${userId}.${ts}.${sig}`
  const expiresAt = new Date((ts + TOKEN_TTL_SECONDS) * 1000).toISOString()

  // Удаляем просроченные/старые токены этого пользователя
  await supabaseAdmin
    .from('qr_tokens')
    .delete()
    .eq('user_id', userId)

  // Сохраняем новый токен
  const { error } = await supabaseAdmin
    .from('qr_tokens')
    .insert({ user_id: userId, token: tokenStr, expires_at: expiresAt })

  if (error) throw new Error(`Ошибка создания QR-токена: ${error.message}`)

  return tokenStr
}

// -----------------------------------------------------------------------------
// Верифицировать QR-токен (вызывается при скане баристой)
// Возвращает userId или null если токен невалиден/просрочен.
// -----------------------------------------------------------------------------
export async function verifyQRToken(tokenStr: string): Promise<string | null> {
  const parts = tokenStr.split('.')
  if (parts.length !== 3) return null

  const [userId, tsStr, sig] = parts
  const ts = parseInt(tsStr, 10)
  if (isNaN(ts)) return null

  // Проверяем подпись
  const expectedSig = signToken(userId, ts)
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null

  // Проверяем TTL
  if (Date.now() / 1000 - ts > TOKEN_TTL_SECONDS) return null

  // Проверяем наличие в БД (не был ли уже использован)
  const { data } = await supabaseAdmin
    .from('qr_tokens')
    .select('id, used_at')
    .eq('token', tokenStr)
    .eq('user_id', userId)
    .single()

  if (!data || data.used_at) return null

  // Помечаем токен как использованный (одноразовый)
  await supabaseAdmin
    .from('qr_tokens')
    .update({ used_at: new Date().toISOString() })
    .eq('token', tokenStr)

  return userId
}

// Декодировать payload из строки токена (без верификации — для отображения)
export function decodeQRPayload(tokenStr: string): QRPayload | null {
  const parts = tokenStr.split('.')
  if (parts.length !== 3) return null
  return { userId: parts[0], token: tokenStr }
}
