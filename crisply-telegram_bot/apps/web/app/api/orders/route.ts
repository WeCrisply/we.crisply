// =============================================================================
// Создание заказа гостем
// POST /api/orders
// Body: { initData: string, dropId: string }
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { verifyTelegramInitData } from '@/lib/telegram'
import { supabaseAdmin } from '@/lib/supabase'

export async function POST(req: NextRequest): Promise<NextResponse> {
  const { initData, dropId } = await req.json()

  const tgData = verifyTelegramInitData(initData)
  if (!tgData?.user) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }

  const telegramId = String(tgData.user.id)

  // Находим пользователя
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single()

  if (!user) {
    return NextResponse.json({ error: 'Пользователь не найден' }, { status: 404 })
  }

  // Атомарно получаем номер партии
  let batchNumber: number
  try {
    const { data, error } = await supabaseAdmin.rpc('claim_batch_number', {
      p_drop_id: dropId,
    })
    if (error) throw error
    batchNumber = data
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 409 })
  }

  // Создаём заказ
  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .insert({
      user_id: user.id,
      drop_id: dropId,
      batch_number: batchNumber,
      status: 'dough',
    })
    .select('*, drop:drops(flavor, batch_size)')
    .single()

  if (orderError) {
    return NextResponse.json({ error: 'Ошибка создания заказа' }, { status: 500 })
  }

  return NextResponse.json(order)
}
