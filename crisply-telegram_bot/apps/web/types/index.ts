// =============================================================================
// Crisply — общие TypeScript-типы
// =============================================================================

// Статусы par-bake приготовления (совпадают со значениями в БД)
export type OrderStatus = 'dough' | 'oven' | 'crust' | 'done'

// Ступени грайнд-лестницы (совпадают со значениями в БД)
export type LadderLevel = 'dough' | 'oven' | 'crust' | 'crispy'

// Престижные тиры
export type TierName =
  | 'taste_council'   // Совет вкуса
  | 'first_hundred'   // Первая сотня
  | 'flavor_author'   // Автор вкуса
  | 'first_crust'     // Первая корочка (первые 10 в партии)
  | 'final_batch'     // Финал партии (последний номер)

export interface User {
  id: string
  telegram_id: string
  username: string | null
  first_name: string | null
  crumbs_balance: number
  ladder_level: LadderLevel
  referral_code: string
  referred_by: string | null
  created_at: string
}

export interface Tier {
  id: string
  user_id: string
  tier_name: TierName
  awarded_at: string
}

export interface Drop {
  id: string
  flavor: string
  description: string | null
  image_url: string | null
  batch_size: number
  batch_counter: number
  starts_at: string
  ends_at: string | null
  is_active: boolean
  created_at: string
}

export interface Order {
  id: string
  user_id: string
  drop_id: string | null
  batch_number: number | null
  status: OrderStatus
  crumbs_awarded: boolean
  created_at: string
  updated_at: string
  // Джоин с drops (опционально)
  drop?: Drop
}

export interface CrumbTransaction {
  id: string
  user_id: string
  amount: number
  reason: string
  order_id: string | null
  created_at: string
}

export interface QRToken {
  id: string
  user_id: string
  token: string
  expires_at: string
  used_at: string | null
  created_at: string
}

export interface FlavorVoteCount {
  flavor: string
  votes: number
}

// Ответ от API скана QR — что видит бариста
export interface QRScanResult {
  user: User
  tiers: Tier[]
  activeOrder: Order | null
}

// Payload, закодированный в QR
export interface QRPayload {
  userId: string
  token: string
}

// Данные Telegram WebApp (initData)
export interface TelegramInitData {
  user?: {
    id: number
    first_name: string
    last_name?: string
    username?: string
    language_code?: string
  }
  chat_instance?: string
  chat_type?: string
  auth_date: number
  hash: string
}

// Русские названия статусов для UI
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  dough: '🟤 Тесто',
  oven: '🔥 В печи',
  crust: '✨ Корочка',
  done: '✅ Готово',
}

// Русские названия уровней лестницы
export const LADDER_LEVEL_LABELS: Record<LadderLevel, string> = {
  dough: 'Тесто',
  oven: 'В печи',
  crust: 'Корочка',
  crispy: 'CRISPY',
}

// Пороги крошек для каждого уровня
export const LADDER_THRESHOLDS: Record<LadderLevel, number> = {
  dough: 0,
  oven: 100,
  crust: 300,
  crispy: 700,
}

// Русские названия престижных тиров
export const TIER_LABELS: Record<TierName, string> = {
  taste_council: '🏛 Совет вкуса',
  first_hundred: '💯 Первая сотня',
  flavor_author: '✍️ Автор вкуса',
  first_crust: '🥇 Первая корочка',
  final_batch: '🔚 Финал партии',
}

// Крошки за покупку (базовое начисление)
export const CRUMBS_PER_ORDER = 50

// Крошки за реферала (получают оба)
export const CRUMBS_PER_REFERRAL = 30
