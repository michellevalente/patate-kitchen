-- Our Kitchen: run this once in Supabase (SQL Editor > New query > paste > Run).
-- 1) Replace the two emails below with yours and Antoine's before running.

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  quantity    numeric not null default 1,
  place       text not null default 'fridge',
  expiry      date,
  barcode     text,
  brand       text,
  image_url   text,
  nutriscore  text,
  added_by    text default (auth.jwt() ->> 'email'),
  created_at  timestamptz not null default now()
);

alter table public.items enable row level security;

drop policy if exists "Only our household" on public.items;
create policy "Only our household" on public.items
  for all to authenticated
  using      ((auth.jwt() ->> 'email') in ('YOUR_EMAIL@example.com', 'ANTOINE_EMAIL@example.com'))
  with check ((auth.jwt() ->> 'email') in ('YOUR_EMAIL@example.com', 'ANTOINE_EMAIL@example.com'));

-- Live updates: when one of you adds something, the other phone updates by itself.
alter publication supabase_realtime add table public.items;
