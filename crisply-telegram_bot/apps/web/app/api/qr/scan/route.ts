// =============================================================================
// Скан QR-кода баристой
// POST /api/qr/scan
// Body: { token: string, adminPassword: string }
// Возвращает данные гостя для отображения в панели баристы
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { verifyQRToken } from '@/lib/qr'
import { supabaseAdmin } from '@/lib/supabase'
import type { QRScanResult } from '@/types'

export async function POST(req: NextRequest): Promise<NextResponse> {
  const { token, adminPassword } = await req.json()

  // Простая авторизация баристы
  if (adminPassword !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  if (!token) {
    return NextResponse.json({ error: 'Токен обязателен' }, { status: 400 })
  }

  // Верифицируем QR-токен и получаем userId
  const userId = await verifyQRToken(token)
  if (!userId) {
    return NextResponse.json({ error: 'QR-код недействителен или просрочен' }, { status: 400 })
  }

  // Загружаем данные гостя
  const { data: user, error: userError } = await supabaseAdmin
    .from('users')
    .select('*')
    .eq('id', userId)
    .single()

  if (userError || !user) {
    return NextResponse.json({ error: 'Пользователь не найден' }, { status: 404 })
  }

  // Тиры
  const { data: tiers } = await supabaseAdmin
    .from('tiers')
    .select('*')
    .eq('user_id', userId)

  // Активный заказ (статус != done)
  const { data: activeOrder } = await supabaseAdmin
    .from('orders')
    .select('*, drop:drops(*)')
    .eq('user_id', userId)
    .neq('status', 'done')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  const result: QRScanResult = {
    user,
    tiers: tiers ?? [],
    activeOrder: activeOrder ?? null,
  }

  return NextResponse.json(result)
}
