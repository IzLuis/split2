-- Email notifications (sent with Resend from the app server).
--
-- profiles.email_notifications: opt-out switch shown on the profile page.
-- profiles.preferred_locale:    language for emails sent to this person. Filled from the
--                               browser language the first time they open the app.
-- balance_reminders:            log of "remind them they owe me" emails, used to allow at
--                               most one reminder per person per group per day. Only the
--                               service role reads or writes it (RLS on, no policies).

alter table public.profiles
  add column if not exists email_notifications boolean not null default true;

alter table public.profiles
  add column if not exists preferred_locale text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_preferred_locale_check'
  ) then
    alter table public.profiles
      add constraint profiles_preferred_locale_check
      check (preferred_locale is null or preferred_locale in ('en', 'es'));
  end if;
end $$;

create table if not exists public.balance_reminders (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  currency char(3) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_balance_reminders_pair_recent
  on public.balance_reminders (group_id, sender_id, recipient_id, created_at desc);

alter table public.balance_reminders enable row level security;
