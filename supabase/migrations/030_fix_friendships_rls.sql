-- 030_fix_friendships_rls.sql
-- Purpose: Harden RLS on the friendships table to ensure direct insertions cannot bypass the friend request workflow.

drop policy if exists "friendships_insert_member" on public.friendships;

create policy "friendships_insert_member"
on public.friendships
for insert
with check (
  (auth.uid() = user_a or auth.uid() = user_b)
  and exists (
    select 1 from public.friend_requests fr
    where fr.status = 'accepted'
      and (
        (fr.requester_id = friendships.user_a and fr.addressee_id = friendships.user_b)
        or (fr.requester_id = friendships.user_b and fr.addressee_id = friendships.user_a)
      )
  )
);
