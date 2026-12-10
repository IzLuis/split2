-- 1) "Settle all debts" from the group settings.
--    settlements.settled_via marks how a settlement was created, so the group's
--    movements can show which ones came from a bulk settle; settle_batch_id groups
--    the settlements of one run.
alter table public.settlements
  add column if not exists settled_via text not null default 'manual';

alter table public.settlements
  add column if not exists settle_batch_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'settlements_settled_via_check'
  ) then
    alter table public.settlements
      add constraint settlements_settled_via_check
      check (settled_via in ('manual', 'settle_all'));
  end if;
end $$;

create index if not exists idx_settlements_batch
  on public.settlements (settle_batch_id)
  where settle_batch_id is not null;

-- 2) A color per person, the same in every group.
--    Handed out in sign-up order (round robin over 10 colors), so people who join
--    around the same time rarely share one. Editable from the profile page.
create sequence if not exists public.profile_color_seq;

alter table public.profiles
  add column if not exists color_index smallint;

with ordered as (
  select id, (row_number() over (order by created_at, id) - 1) % 10 as idx
  from public.profiles
)
update public.profiles p
set color_index = ordered.idx
from ordered
where p.id = ordered.id
  and p.color_index is null;

select setval(
  'public.profile_color_seq',
  greatest((select count(*) from public.profiles), 1),
  (select count(*) from public.profiles) > 0
);

alter table public.profiles
  alter column color_index set default (nextval('public.profile_color_seq') % 10);

update public.profiles set color_index = 0 where color_index is null;

alter table public.profiles
  alter column color_index set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_color_index_check'
  ) then
    alter table public.profiles
      add constraint profiles_color_index_check
      check (color_index between 0 and 9);
  end if;
end $$;
