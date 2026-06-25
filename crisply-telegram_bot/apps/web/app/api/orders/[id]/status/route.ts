// =============================================================================
// Смена статуса заказа баристой
// PATCH /api/orders/[id]/status
// Body: { status: OrderStatus, adminPassword: string }
//
// Единый источник правды:
//   1. Обновляем статус в Supabase
//   2. Supabase Realtime автоматически обновляет Mini App гостя
//   3. Этот роут дополнительно шлёт пуш через Telegram Bot API
//   4. При статусе 'done' — начисляем крошки, если ещё не начислены
//   5. Присваиваем тиры 'first_crust' и 'final_batch' при необходимости
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { sendTelegramMessage, getStatusPushText } from '@/lib/telegram'
import type { OrderStatus } from '@/types'
import { CRUMBS_PER_ORDER } from '@/types'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const { status, adminPassword } = await req.json() as {
    status: OrderStatus
    adminPassword: string
  }

  if (adminPassword !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  const validStatuses: OrderStatus[] = ['dough', 'oven', 'crust', 'done']
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: 'Неверный статус' }, { status: 400 })
  }

  // Загружаем заказ вместе с пользователем и дропом
  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('*, user:users(id, telegram_id), drop:drops(batch_size, flavor)')
    .eq('id', params.id)
    .single()

  if (orderError || !order) {
    return NextResponse.json({ error: 'Заказ не найден' }, { status: 404 })
  }

  // Обновляем статус (Realtime автоматически уведомит Mini App)
  const { error: updateError } = await supabaseAdmin
    .from('orders')
    .update({ status })
    .eq('id', params.id)

  if (updateError) {
    return NextResponse.json({ error: 'Ошибка обновления статуса' }, { status: 500 })
  }

  // Начисляем крошки при завершении заказа (только один раз)
  if (status === 'done' && !order.crumbs_awarded) {
    await supabaseAdmin.rpc('award_crumbs', {
      p_user_id: order.user.id,
      p_amount: CRUMBS_PER_ORDER,
      p_reason: 'order',
      p_order_id: order.id,
    })

    // Помечаем, что крошки уже начислены
    await supabaseAdmin
      .from('orders')
      .update({ crumbs_awarded: true })
      .eq('id', params.id)

    // Проверяем тир «Первая корочка» (первые 10 номеров партии)
    if (order.batch_number && order.batch_number <= 10) {
      await supabaseAdmin.from('tiers').upsert({
        user_id: order.user.id,
        tier_name: 'first_crust',
      })
    }

    // Проверяем тир «Финал партии» (последний номер)
    const batchSize = order.drop?.batch_size ?? 0
    if (order.batch_number && order.batch_number === batchSize) {
      await supabaseAdmin.from('tiers').upsert({
        user_id: order.user.id,
        tier_name: 'final_batch',
      })
    }
  }

  // Шлём пуш-уведомление в Telegram
  const pushText = getStatusPushText(
    status,
    order.batch_number,
    order.drop?.batch_size ?? 0
  )
  await sendTelegramMessage(order.user.telegram_id, pushText)

  return NextResponse.json({ ok: true, status })
}
