// =============================================================================
// Дропы: список активных (GET) и управление (POST/PATCH) для админа
// GET /api/drops — публичный, возвращает активные дропы
// POST /api/drops — создать дроп (требует adminPassword)
// PATCH /api/drops/[id] — обновить is_active (требует adminPassword)
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

// Публичный список активных дропов
export async function GET(): Promise<NextResponse> {
  const { data, error } = await supabaseAdmin
    .from('drops')
    .select('*')
    .eq('is_active', true)
    .order('ends_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// Создание нового дропа (только для баристы)
export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.json()

  if (body.adminPassword !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  const { flavor, description, image_url, batch_size, starts_at, ends_at } = body

  const { data, error } = await supabaseAdmin
    .from('drops')
    .insert({ flavor, description, image_url, batch_size, starts_at, ends_at, is_active: false })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
