-- =============================================================================
-- Crisply: начальная миграция — все таблицы, индексы, RLS-политики
-- =============================================================================

-- Включаем расширение для UUID
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- ПОЛЬЗОВАТЕЛИ
-- telegram_id — строка, потому что Telegram-ID бывает > 2^31
-- ladder_level — ступень грайнд-лестницы: 'dough' | 'oven' | 'crust' | 'crispy'
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  telegram_id   text unique not null,
  username      text,
  first_name    text,
  crumbs_balance integer not null default 0,
  ladder_level  text not null default 'dough'
                  check (ladder_level in ('dough','oven','crust','crispy')),
  referral_code text unique default substr(md5(random()::text), 1, 8),
  referred_by   uuid references public.users(id),
  created_at    timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- ПРЕСТИЖНЫЕ ТИРЫ (многие-ко-многим: один гость — несколько тиров)
-- tier_name: 'taste_council' | 'first_hundred' | 'flavor_author' | 'first_crust' | 'final_batch'
-- -----------------------------------------------------------------------------
create table if not exists public.tiers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  tier_name   text not null,
  awarded_at  timestamptz not null default now(),
  unique(user_id, tier_name)
);

-- -----------------------------------------------------------------------------
-- ДРОПЫ И АКЦИИ
-- batch_counter — счётчик выданных номеров в этой партии
-- -----------------------------------------------------------------------------
create table if not exists public.drops (
  id             uuid primary key default gen_random_uuid(),
  flavor         text not null,
  description    text,
  image_url      text,
  batch_size     integer not null default 50,
  batch_counter  integer not null default 0,
  starts_at      timestamptz not null default now(),
  ends_at        timestamptz,
  is_active      boolean not null default false,
  created_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- ЗАКАЗЫ
-- batch_number — порядковый номер в партии (#044/050)
-- status:      'dough' | 'oven' | 'crust' | 'done'
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  drop_id      uuid references public.drops(id),
  batch_number integer,               -- номер в партии
  status       text not null default 'dough'
                 check (status in ('dough','oven','crust','done')),
  crumbs_awarded boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Триггер: обновляем updated_at при изменении статуса
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- ИСТОРИЯ КРОШЕК (audit log)
-- -----------------------------------------------------------------------------
create table if not exists public.crumb_transactions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  amount     integer not null,          -- положительное — начисление, отрицательное — списание
  reason     text not null,             -- 'order' | 'referral' | 'reward' | ...
  order_id   uuid references public.orders(id),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- QR-ТОКЕНЫ (ротируются при каждом скане или по TTL)
-- -----------------------------------------------------------------------------
create table if not exists public.qr_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  token      text unique not null,
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- ГОЛОСОВАНИЕ ЗА ВКУС СЛЕДУЮЩЕГО ДРОПА
-- -----------------------------------------------------------------------------
create table if not exists public.flavor_votes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  flavor     text not null,
  created_at timestamptz not null default now(),
  unique(user_id)              -- один гость — один голос
);

-- Агрегированный счётчик голосов по вкусам (обновляется триггером)
create table if not exists public.flavor_vote_counts (
  flavor text primary key,
  votes  integer not null default 0
);

-- Триггер: при вставке/смене голоса обновляем счётчики
create or replace function public.update_flavor_vote_counts()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'INSERT' then
    insert into public.flavor_vote_counts(flavor, votes)
    values (new.flavor, 1)
    on conflict (flavor) do update set votes = flavor_vote_counts.votes + 1;
  elsif TG_OP = 'UPDATE' then
    -- уменьшаем старый
    update public.flavor_vote_counts set votes = votes - 1 where flavor = old.flavor;
    -- увеличиваем новый
    insert into public.flavor_vote_counts(flavor, votes)
    values (new.flavor, 1)
    on conflict (flavor) do update set votes = flavor_vote_counts.votes + 1;
  elsif TG_OP = 'DELETE' then
    update public.flavor_vote_counts set votes = votes - 1 where flavor = old.flavor;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger flavor_votes_count_trigger
  after insert or update or delete on public.flavor_votes
  for each row execute function public.update_flavor_vote_counts();

-- =============================================================================
-- ИНДЕКСЫ
-- =============================================================================
create index if not exists idx_orders_user_id   on public.orders(user_id);
create index if not exists idx_orders_status    on public.orders(status);
create index if not exists idx_orders_drop_id   on public.orders(drop_id);
create index if not exists idx_crumb_tx_user    on public.crumb_transactions(user_id);
create index if not exists idx_qr_tokens_token  on public.qr_tokens(token);
create index if not exists idx_qr_tokens_user   on public.qr_tokens(user_id);
create index if not exists idx_drops_active     on public.drops(is_active) where is_active = true;

-- =============================================================================
-- ROW LEVEL SECURITY
-- Гость видит только свои данные.
-- Все записи/обновления от лица пользователя идут через service_role на сервере.
-- =============================================================================

alter table public.users               enable row level security;
alter table public.tiers               enable row level security;
alter table public.drops               enable row level security;
alter table public.orders              enable row level security;
alter table public.crumb_transactions  enable row level security;
alter table public.qr_tokens           enable row level security;
alter table public.flavor_votes        enable row level security;
alter table public.flavor_vote_counts  enable row level security;

-- Вспомогательная функция: получить user.id по telegram_id из JWT-заголовка
-- (JWT не используем — авторизация через initData HMAC, поэтому
--  все клиентские запросы идут через API-роуты Next.js с service_role.
--  RLS оставляем как защиту на случай прямого обращения к БД.)

-- Публичное чтение активных дропов — разрешено всем
create policy "drops_public_read"
  on public.drops for select
  using (is_active = true);

-- Публичное чтение счётчика голосов
create policy "flavor_vote_counts_public_read"
  on public.flavor_vote_counts for select
  using (true);

-- Остальные таблицы — только через service_role (серверные API-роуты)
-- Для anon-роли запрещаем всё; Next.js использует SUPABASE_SERVICE_ROLE_KEY

-- users: запрет для anon
create policy "users_deny_anon" on public.users for all to anon using (false);
create policy "tiers_deny_anon" on public.tiers for all to anon using (false);
create policy "orders_deny_anon" on public.orders for all to anon using (false);
create policy "crumb_tx_deny_anon" on public.crumb_transactions for all to anon using (false);
create policy "qr_tokens_deny_anon" on public.qr_tokens for all to anon using (false);
create policy "flavor_votes_deny_anon" on public.flavor_votes for all to anon using (false);

-- =============================================================================
-- ФУНКЦИЯ: атомарная выдача номера партии
-- Возвращает следующий batch_number и инкрементирует счётчик в дропе.
-- Вызывается с service_role, поэтому RLS не мешает.
-- =============================================================================
create or replace function public.claim_batch_number(p_drop_id uuid)
returns integer language plpgsql security definer as $$
declare
  v_number integer;
begin
  update public.drops
  set    batch_counter = batch_counter + 1
  where  id = p_drop_id
    and  batch_counter < batch_size   -- не превышаем размер партии
  returning batch_counter into v_number;

  if v_number is null then
    raise exception 'Партия закрыта или дроп не найден';
  end if;

  return v_number;
end;
$$;

-- =============================================================================
-- ФУНКЦИЯ: начисление крошек + обновление ladder_level
-- Пороги уровней: dough=0, oven=100, crust=300, crispy=700
-- =============================================================================
create or replace function public.award_crumbs(
  p_user_id uuid,
  p_amount  integer,
  p_reason  text,
  p_order_id uuid default null
)
returns void language plpgsql security definer as $$
declare
  v_balance integer;
begin
  -- Атомарно увеличиваем баланс
  update public.users
  set crumbs_balance = crumbs_balance + p_amount
  where id = p_user_id
  returning crumbs_balance into v_balance;

  -- Лог транзакции
  insert into public.crumb_transactions(user_id, amount, reason, order_id)
  values (p_user_id, p_amount, p_reason, p_order_id);

  -- Обновляем уровень лестницы
  update public.users
  set ladder_level = case
    when v_balance >= 700 then 'crispy'
    when v_balance >= 300 then 'crust'
    when v_balance >= 100 then 'oven'
    else 'dough'
  end
  where id = p_user_id;
end;
$$;
