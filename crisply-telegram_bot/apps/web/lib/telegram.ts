// =============================================================================
// Утилиты для работы с Telegram Bot API
// =============================================================================

import crypto from 'crypto'
import type { TelegramInitData } from '@/types'

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!

// -----------------------------------------------------------------------------
// Верификация initData от Telegram WebApp
// Алгоритм: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
// -----------------------------------------------------------------------------
export function verifyTelegramInitData(initDataRaw: string): TelegramInitData | null {
  try {
    const params = new URLSearchParams(initDataRaw)
    const hash = params.get('hash')
    if (!hash) return null

    // Собираем строку для проверки (все параметры кроме hash, отсортированные по алфавиту)
    params.delete('hash')
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n')

    // HMAC-SHA256: ключ = HMAC("WebAppData", bot_token), данные = dataCheckString
    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(BOT_TOKEN)
      .digest()

    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex')

    if (expectedHash !== hash) return null

    // Проверяем свежесть данных (не старше 24 часов)
    const authDate = parseInt(params.get('auth_date') ?? '0', 10)
    if (Date.now() / 1000 - authDate > 86400) return null

    // Парсим данные пользователя
    const userStr = params.get('user')
    const user = userStr ? JSON.parse(userStr) : undefined

    return {
      user,
      auth_date: authDate,
      hash,
      chat_instance: params.get('chat_instance') ?? undefined,
      chat_type: params.get('chat_type') ?? undefined,
    }
  } catch {
    return null
  }
}

// -----------------------------------------------------------------------------
// Отправка сообщения пользователю через бота
// -----------------------------------------------------------------------------
export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  extra?: {
    parse_mode?: 'HTML' | 'Markdown' | 'MarkdownV2'
    reply_markup?: object
  }
): Promise<boolean> {
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: extra?.parse_mode ?? 'HTML',
          reply_markup: extra?.reply_markup,
        }),
      }
    )
    if (!res.ok) {
      console.error('[Telegram] sendMessage error:', await res.text())
      return false
    }
    return true
  } catch (err) {
    console.error('[Telegram] sendMessage exception:', err)
    return false
  }
}

// -----------------------------------------------------------------------------
// Пуш-уведомления о смене статуса заказа (брендовые тексты)
// -----------------------------------------------------------------------------
export function getStatusPushText(
  status: string,
  batchNumber: number | null,
  batchSize: number
): string {
  const num = batchNumber ? `#${String(batchNumber).padStart(3, '0')}/${batchSize}` : ''

  const messages: Record<string, string> = {
    oven: `🔥 <b>WE ARE CRISPLY</b>\n\nПеченье ${num} уже в духовке. Тесто набирает характер — чуть терпения.`,
    crust:
      `✨ <b>Готово. Печенье ${num} хрустит</b>\n\n~90 секунд идеальной корочки. Забирай прямо сейчас — мы не можем остановить время.`,
    done: `✅ <b>WE ARE CRISPLY</b>\n\nПеченье ${num} ждёт тебя. Крошки начислены — спасибо, что выбрал нас сегодня. 🍪`,
  }

  return messages[status] ?? `📦 Статус заказа ${num} обновлён: ${status}`
}

// -----------------------------------------------------------------------------
// Верификация секрета webhook (X-Telegram-Bot-Api-Secret-Token)
// -----------------------------------------------------------------------------
export function verifyWebhookSecret(headerSecret: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET
  if (!expected) return true // если не задан — пропускаем проверку (только для dev)
  return headerSecret === expected
}
