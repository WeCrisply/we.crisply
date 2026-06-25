// История транзакций крошек пользователя
// GET /api/user/crumbs?initData=...

import { NextRequest, NextResponse } from 'next/server'
import { verifyTelegramInitData } from '@/lib/telegram'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(req: NextRequest): Promise<NextResponse> {
  const initData = req.nextUrl.searchParams.get('initData')
  if (!initData) return NextResponse.json({ error: 'initData обязателен' }, { status: 400 })

  const tgData = verifyTelegramInitData(initData)
  if (!tgData?.user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })

  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('telegram_id', String(tgData.user.id))
    .single()

  if (!user) return NextResponse.json({ transactions: [] })

  const { data: transactions } = await supabaseAdmin
    .from('crumb_transactions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30)

  return NextResponse.json({ transactions: transactions ?? [] })
}
