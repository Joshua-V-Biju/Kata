-- Multi-device Web Push subscription storage for Kata
-- Run this in your Supabase SQL Editor (Project -> SQL Editor -> New Query)

create table if not exists public.kata_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  device_key text not null,
  device_label text not null default 'Browser',
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  timezone text not null default 'Asia/Kolkata',
  last_reminded_date text,
  last_reminded_at bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_kata_push_subscriptions_user_id
  on public.kata_push_subscriptions (user_id);

create index if not exists idx_kata_push_subscriptions_device_key
  on public.kata_push_subscriptions (device_key);

alter table public.kata_push_subscriptions enable row level security;

-- Authenticated users can manage their own registered devices
drop policy if exists "Users can view their own push subscriptions" on public.kata_push_subscriptions;
create policy "Users can view their own push subscriptions"
  on public.kata_push_subscriptions for select
  using (auth.uid() is not null and auth.uid()::text = user_id);

drop policy if exists "Users can insert their own push subscriptions" on public.kata_push_subscriptions;
create policy "Users can insert their own push subscriptions"
  on public.kata_push_subscriptions for insert
  with check (auth.uid() is not null and auth.uid()::text = user_id);

drop policy if exists "Users can update their own push subscriptions" on public.kata_push_subscriptions;
create policy "Users can update their own push subscriptions"
  on public.kata_push_subscriptions for update
  using (auth.uid() is not null and auth.uid()::text = user_id)
  with check (auth.uid() is not null and auth.uid()::text = user_id);

drop policy if exists "Users can delete their own push subscriptions" on public.kata_push_subscriptions;
create policy "Users can delete their own push subscriptions"
  on public.kata_push_subscriptions for delete
  using (auth.uid() is not null and auth.uid()::text = user_id);
