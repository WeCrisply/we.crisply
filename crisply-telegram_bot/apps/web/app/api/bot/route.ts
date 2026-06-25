// =============================================================================
// Telegram Webhook — обрабатывает входящие update от Telegram
// POST /api/bot
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { verifyWebhookSecret } from '@/lib/telegram'
import { handleStart, handleDrops, handleVote, handleVoteMenu } from '@/lib/bot/handlers'

export async function POST(req: NextRequest): Promise<NextResponse> {
  // Проверяем секрет webhook (защита от левых запросов)
  const secret = req.headers.get('x-telegram-bot-api-secret-token')
  if (!verifyWebhookSecret(secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let update: TelegramUpdate
  try {
    update = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  try {
    // Обрабатываем сообщения
    if (update.message) {
      const msg = update.message
      const telegramId = String(msg.from?.id ?? '')
      const firstName = msg.from?.first_name ?? 'Гость'
      const username = msg.from?.username ?? null
      const text = msg.text ?? ''

      if (text.startsWith('/start')) {
        // Deep link: /start REFERRAL_CODE
        const parts = text.split(' ')
        const refCode = parts[1] ?? undefined
        await handleStart(telegramId, firstName, username, refCode)

      } else if (text === '/drops' || text === 'Акции') {
        await handleDrops(telegramId)

      } else if (text === '/vote' || text === 'Голосовать за вкус') {
        await handleVoteMenu(telegramId)

      } else if (text === '/help') {
        // Минимальная справка
        const { sendTelegramMessage } = await import('@/lib/telegram')
        await sendTelegramMessage(
          telegramId,
          '🍪 <b>CRISPLY — команды</b>\n\n' +
          '/start — открыть личный кабинет\n' +
          '/drops — актуальные дропы и акции\n' +
          '/vote — голосовать за вкус следующего дропа\n\n' +
          '<i>WE ARE CRISPLY</i>'
        )
      }
    }

    // Обрабатываем нажатия inline-кнопок (голосование)
    if (update.callback_query) {
      const cb = update.callback_query
      const telegramId = String(cb.from?.id ?? '')
      const data = cb.data ?? ''

      if (data.startsWith('vote:')) {
        const flavor = data.slice(5)
        await handleVote(telegramId, flavor, cb.id)
      }
    }
  } catch (err) {
    console.error('[Webhook] Ошибка обработки update:', err)
  }

  // Всегда возвращаем 200, чтобы Telegram не повторял запрос
  return NextResponse.json({ ok: true })
}

// Типы Telegram Update (минимальный набор)
interface TelegramUpdate {
  update_id: number
  message?: {
    message_id: number
    from?: { id: number; first_name: string; username?: string }
    text?: string
  }
  callback_query?: {
    id: string
    from: { id: number; username?: string }
    data?: string
    message?: object
  }
}
