// Все дропы для админа (включая неактивные)
// GET /api/admin/drops?adminPassword=...

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(req: NextRequest): Promise<NextResponse> {
  const pass = req.nextUrl.searchParams.get('adminPassword')
  if (pass !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  const { data, error } = await supabaseAdmin
    .from('drops')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
