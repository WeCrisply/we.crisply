// =============================================================================
// Начисление крошек баристой вручную
// POST /api/admin/crumbs
// Body: { userId: string, amount: number, reason: string, adminPassword: string }
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function POST(req: NextRequest): Promise<NextResponse> {
  const { userId, amount, reason, adminPassword } = await req.json()

  if (adminPassword !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  if (!userId || !amount || !reason) {
    return NextResponse.json({ error: 'Укажи userId, amount, reason' }, { status: 400 })
  }

  const { error } = await supabaseAdmin.rpc('award_crumbs', {
    p_user_id: userId,
    p_amount: amount,
    p_reason: reason,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
