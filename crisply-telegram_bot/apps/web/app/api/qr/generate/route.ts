// =============================================================================
// Генерация QR-токена для гостя
// POST /api/qr/generate
// Body: { initData: string }  — initData из Telegram WebApp
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { verifyTelegramInitData } from '@/lib/telegram'
import { supabaseAdmin } from '@/lib/supabase'
import { issueQRToken } from '@/lib/qr'

export async function POST(req: NextRequest): Promise<NextResponse> {
  const { initData } = await req.json()
  if (!initData) {
    return NextResponse.json({ error: 'initData обязателен' }, { status: 400 })
  }

  // Верифицируем подпись от Telegram
  const tgData = verifyTelegramInitData(initData)
  if (!tgData || !tgData.user) {
    return NextResponse.json({ error: 'Неверная подпись initData' }, { status: 401 })
  }

  const telegramId = String(tgData.user.id)

  // Находим пользователя в БД
  const { data: user, error } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single()

  if (error || !user) {
    return NextResponse.json({ error: 'Пользователь не найден' }, { status: 404 })
  }

  // Выпускаем новый QR-токен (старый аннулируется)
  const token = await issueQRToken(user.id)

  return NextResponse.json({ token, userId: user.id })
}
