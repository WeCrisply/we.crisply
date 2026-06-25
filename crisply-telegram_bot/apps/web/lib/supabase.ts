// =============================================================================
// Supabase клиенты
// Два клиента: анонимный (для чтения публичных данных) и service_role (для записи).
// Service role используется ТОЛЬКО на сервере — никогда не передаём в браузер.
// =============================================================================

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Анонимный клиент — безопасно использовать в браузере
export const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)

// Серверный клиент с полными правами (обходит RLS)
// Экспортируем только для серверных компонентов и API-роутов
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
})
