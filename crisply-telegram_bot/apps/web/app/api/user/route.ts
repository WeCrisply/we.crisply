// =============================================================================
// Данные текущего пользователя для Mini App
// GET /api/user?initData=...
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { verifyTelegramInitData } from '@/lib/telegram'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(req: NextRequest): Promise<NextResponse> {
  const initData = req.nextUrl.searchParams.get('initData')
  if (!initData) return NextResponse.json({ error: 'initData обязателен' }, { status: 400 })

  const tgData = verifyTelegramInitData(initData)
  if (!tgData?.user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })

  const telegramId = String(tgData.user.id)

  // Регистрируем пользователя если первый визит
  const { data: user } = await supabaseAdmin
    .from('users')
    .upsert(
      {
        telegram_id: telegramId,
        username: tgData.user.username ?? null,
        first_name: tgData.user.first_name,
      },
      { onConflict: 'telegram_id', ignoreDuplicates: false }
    )
    .select('*')
    .single()

  if (!user) return NextResponse.json({ error: 'Ошибка загрузки данных' }, { status: 500 })

  // Тиры пользователя
  const { data: tiers } = await supabaseAdmin
    .from('tiers')
    .select('*')
    .eq('user_id', user.id)

  // Последний заказ с дропом
  const { data: recentOrders } = await supabaseAdmin
    .from('orders')
    .select('*, drop:drops(*)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(5)

  // Активный дроп
  const { data: activeDrop } = await supabaseAdmin
    .from('drops')
    .select('*')
    .eq('is_active', true)
    .order('ends_at', { ascending: true })
    .limit(1)
    .single()

  return NextResponse.json({
    user,
    tiers: tiers ?? [],
    recentOrders: recentOrders ?? [],
    activeDrop: activeDrop ?? null,
  })
}
