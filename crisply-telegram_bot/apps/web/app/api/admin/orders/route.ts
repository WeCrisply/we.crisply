// =============================================================================
// Список всех заказов для панели баристы
// GET /api/admin/orders?adminPassword=...
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(req: NextRequest): Promise<NextResponse> {
  const pass = req.nextUrl.searchParams.get('adminPassword')
  if (pass !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('*, user:users(telegram_id, first_name, username, crumbs_balance), drop:drops(flavor, batch_size)')
    .neq('status', 'done')
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
