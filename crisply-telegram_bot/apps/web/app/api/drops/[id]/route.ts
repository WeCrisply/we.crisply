// =============================================================================
// Активация/деактивация дропа
// PATCH /api/drops/[id]
// Body: { is_active: boolean, adminPassword: string }
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const { is_active, adminPassword, ...rest } = await req.json()

  if (adminPassword !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 })
  }

  const updates: Record<string, unknown> = {}
  if (typeof is_active === 'boolean') updates.is_active = is_active
  // Можно обновлять и другие поля (description, ends_at и т.д.)
  const allowed = ['flavor', 'description', 'image_url', 'batch_size', 'ends_at']
  for (const key of allowed) {
    if (rest[key] !== undefined) updates[key] = rest[key]
  }

  const { data, error } = await supabaseAdmin
    .from('drops')
    .update(updates)
    .eq('id', params.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
