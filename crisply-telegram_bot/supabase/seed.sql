-- =============================================================================
-- Crisply: тестовые данные для локальной разработки
-- =============================================================================

-- Тестовый пользователь (telegram_id = '123456789')
insert into public.users (telegram_id, username, first_name, crumbs_balance, ladder_level, referral_code)
values ('123456789', 'test_user', 'Алексей', 250, 'oven', 'TESTCODE')
on conflict (telegram_id) do nothing;

-- Второй пользователь для тестирования реферальной механики
insert into public.users (telegram_id, username, first_name, crumbs_balance, ladder_level, referral_code)
values ('987654321', 'barista_test', 'Мария', 750, 'crispy', 'BARICODE')
on conflict (telegram_id) do nothing;

-- Активный дроп
insert into public.drops (flavor, description, image_url, batch_size, batch_counter, starts_at, ends_at, is_active)
values (
  'Фисташка × Малина',
  'Лимитированная партия: фисташковое тесто, малиновый джем, хрустящая корочка',
  null,
  50,
  12,
  now(),
  now() + interval '3 days',
  true
);

-- Неактивный будущий дроп
insert into public.drops (flavor, description, image_url, batch_size, batch_counter, starts_at, ends_at, is_active)
values (
  'Чёрный кунжут × Мисо',
  'Умами-сессия: кунжутное тесто, мисо-карамель',
  null,
  30,
  0,
  now() + interval '7 days',
  now() + interval '10 days',
  false
);

-- Тестовый заказ
with u as (select id from public.users where telegram_id = '123456789'),
     d as (select id from public.drops where is_active = true limit 1)
insert into public.orders (user_id, drop_id, batch_number, status)
select u.id, d.id, 12, 'oven'
from u, d;

-- Тестовые крошки-транзакции
with u as (select id from public.users where telegram_id = '123456789')
insert into public.crumb_transactions (user_id, amount, reason)
select id, 100, 'order' from u
union all
select id, 100, 'order' from u
union all
select id, 50, 'referral' from u;

-- Счётчики голосов за вкусы
insert into public.flavor_vote_counts (flavor, votes)
values
  ('Матча × Юзу', 8),
  ('Шоколад × Флёрдоранж', 5),
  ('Бурбон-ваниль × Пекан', 12)
on conflict (flavor) do update set votes = excluded.votes;
