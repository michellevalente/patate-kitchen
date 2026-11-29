-- Our Kitchen: run this once in Supabase (SQL Editor > New query > paste > Run).
-- Only the emails listed below can see the kitchen. Add Antoine's later.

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
grant select, insert, update, delete on public.items to authenticated;

drop policy if exists "Only our household" on public.items;
create policy "Only our household" on public.items
  for all to authenticated
  using      ((auth.jwt() ->> 'email') in ('michelle.valentes@gmail.com'))
  with check ((auth.jwt() ->> 'email') in ('michelle.valentes@gmail.com'));

-- Live updates: when one of you adds something, the other phone updates by itself.
alter publication supabase_realtime add table public.items;

alter table public.items add column if not exists category text;
