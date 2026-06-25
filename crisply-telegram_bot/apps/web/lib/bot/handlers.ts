// =============================================================================
// Обработчики команд Telegram-бота
// =============================================================================

import { supabaseAdmin } from '@/lib/supabase'
import { sendTelegramMessage } from '@/lib/telegram'
import type { Drop } from '@/types'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? ''

// -----------------------------------------------------------------------------
// /start — приветствие + кнопка открытия Mini App
// Регистрирует пользователя, если он новый.
// -----------------------------------------------------------------------------
export async function handleStart(
  telegramId: string,
  firstName: string,
  username: string | null,
  referralCode?: string // код из deep link (/start REF_CODE)
): Promise<void> {
  // Ищем пользователя
  const { data: existing } = await supabaseAdmin
    .from('users')
    .select('id, referred_by')
    .eq('telegram_id', telegramId)
    .single()

  let userId = existing?.id

  if (!existing) {
    // Новый пользователь — регистрируем
    const { data: newUser, error } = await supabaseAdmin
      .from('users')
      .insert({
        telegram_id: telegramId,
        username,
        first_name: firstName,
      })
      .select('id')
      .single()

    if (error) {
      console.error('[Bot] Ошибка регистрации:', error)
      return
    }
    userId = newUser.id

    // Обработка реферального кода
    if (referralCode && userId) {
      const { data: referrer } = await supabaseAdmin
        .from('users')
        .select('id, telegram_id')
        .eq('referral_code', referralCode)
        .single()

      if (referrer && referrer.id !== userId) {
        // Привязываем реферала
        await supabaseAdmin
          .from('users')
          .update({ referred_by: referrer.id })
          .eq('id', userId)

        // Начисляем крошки обоим через серверную функцию
        await supabaseAdmin.rpc('award_crumbs', {
          p_user_id: userId,
          p_amount: 30,
          p_reason: 'referral_new_user',
        })
        await supabaseAdmin.rpc('award_crumbs', {
          p_user_id: referrer.id,
          p_amount: 30,
          p_reason: 'referral_invited',
        })

        // Уведомляем реферера
        await sendTelegramMessage(
          referrer.telegram_id,
          `✨ По твоей ссылке пришёл новый гость — <b>${firstName}</b>.\n+30 крошек тебе и другу. WE ARE CRISPLY 🍪`
        )

        // Проверяем тир «Первая сотня» (первые 100 зарегистрированных)
        const { count } = await supabaseAdmin
          .from('users')
          .select('*', { count: 'exact', head: true })

        if (count && count <= 100) {
          await supabaseAdmin.from('tiers').upsert({
            user_id: userId,
            tier_name: 'first_hundred',
          })
        }
      }
    }
  }

  // Отправляем приветствие с кнопкой Mini App
  await sendTelegramMessage(
    telegramId,
    `☕ Привет, <b>${firstName}</b>! Добро пожаловать в <b>CRISPLY</b>.\n\nМы — специальный кофе и хрустящее печенье ручной работы. Каждая партия лимитирована.\n\nОткрой личный кабинет, чтобы отслеживать свой заказ, копить крошки и поймать нужный номер партии.`,
    {
      reply_markup: {
        inline_keyboard: [[
          {
            text: '🍪 Открыть личный кабинет',
            web_app: { url: APP_URL },
          },
        ]],
      },
    }
  )
}

// -----------------------------------------------------------------------------
// /drops — список активных дропов
// -----------------------------------------------------------------------------
export async function handleDrops(telegramId: string): Promise<void> {
  const { data: drops } = await supabaseAdmin
    .from('drops')
    .select('*')
    .eq('is_active', true)
    .order('ends_at', { ascending: true })

  if (!drops || drops.length === 0) {
    await sendTelegramMessage(
      telegramId,
      '🕐 Сейчас активных дропов нет.\n\nПодпишись — когда появится новый, ты узнаешь первым. <b>WE ARE CRISPLY</b>'
    )
    return
  }

  for (const drop of drops as Drop[]) {
    const endsAt = drop.ends_at ? new Date(drop.ends_at) : null
    const timeLeft = endsAt ? formatTimeLeft(endsAt) : 'бессрочно'
    const remaining = drop.batch_size - drop.batch_counter

    const text =
      `🍪 <b>${drop.flavor}</b>\n\n` +
      `${drop.description ?? ''}\n\n` +
      `📦 Осталось в партии: <b>${remaining}/${drop.batch_size}</b>\n` +
      `⏱ Дроп заканчивается через: <b>${timeLeft}</b>`

    await sendTelegramMessage(telegramId, text, {
      reply_markup: {
        inline_keyboard: [[
          {
            text: '🛒 Заказать в личном кабинете',
            web_app: { url: `${APP_URL}?drop=${drop.id}` },
          },
        ]],
      },
    })
  }
}

// -----------------------------------------------------------------------------
// Голосование за вкус (callback_data: 'vote:<flavor>')
// -----------------------------------------------------------------------------
export async function handleVote(
  telegramId: string,
  flavor: string,
  callbackQueryId: string
): Promise<void> {
  // Находим пользователя
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single()

  if (!user) {
    await answerCallbackQuery(callbackQueryId, 'Сначала зарегистрируйся через /start')
    return
  }

  // Upsert голос (меняем если уже голосовал)
  await supabaseAdmin
    .from('flavor_votes')
    .upsert({ user_id: user.id, flavor }, { onConflict: 'user_id' })

  // Текущий рейтинг
  const { data: counts } = await supabaseAdmin
    .from('flavor_vote_counts')
    .select('*')
    .order('votes', { ascending: false })
    .limit(3)

  const ranking = (counts ?? [])
    .map((c: { flavor: string; votes: number }, i: number) => `${i + 1}. ${c.flavor} — ${c.votes} голосов`)
    .join('\n')

  await answerCallbackQuery(callbackQueryId, `✅ Голос за "${flavor}" принят!`)
  await sendTelegramMessage(
    telegramId,
    `🗳 Рейтинг вкусов:\n\n${ranking}\n\n<i>Победитель станет следующим дропом. WE ARE CRISPLY</i>`
  )
}

// -----------------------------------------------------------------------------
// Показать меню голосования за вкус
// -----------------------------------------------------------------------------
export async function handleVoteMenu(telegramId: string): Promise<void> {
  const flavors = ['Матча × Юзу', 'Шоколад × Флёрдоранж', 'Бурбон-ваниль × Пекан', 'Чёрный кунжут × Мисо']

  await sendTelegramMessage(
    telegramId,
    '🗳 <b>Выбери вкус следующего дропа</b>\n\nТолько один голос — выбирай мудро.',
    {
      reply_markup: {
        inline_keyboard: flavors.map(f => [
          { text: f, callback_data: `vote:${f}` },
        ]),
      },
    }
  )
}

// -----------------------------------------------------------------------------
// Ответ на callback_query (подтверждение нажатия inline-кнопки)
// -----------------------------------------------------------------------------
async function answerCallbackQuery(queryId: string, text: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ callback_query_id: queryId, text }),
  })
}

// -----------------------------------------------------------------------------
// Утилита: форматирует оставшееся время до даты
// -----------------------------------------------------------------------------
function formatTimeLeft(date: Date): string {
  const diff = date.getTime() - Date.now()
  if (diff <= 0) return 'закончился'

  const hours = Math.floor(diff / 3600000)
  const minutes = Math.floor((diff % 3600000) / 60000)

  if (hours >= 48) return `${Math.floor(hours / 24)} дн.`
  if (hours >= 1) return `${hours} ч. ${minutes} мин.`
  return `${minutes} мин.`
}
