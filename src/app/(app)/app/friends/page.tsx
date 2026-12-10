import { ensureProfileAndClient } from '@/lib/auth';
import { getFriendProfiles, getPendingFriendRequests } from '@/lib/friends';
import { getRequestLocale } from '@/lib/i18n/server';
import { loadMemberColorIndexes } from '@/lib/member-colors';
import type { AddFriendFormState } from './actions';
import { FriendsClient } from './friends-client';

export default async function FriendsPage() {
  const locale = await getRequestLocale();
  const { user, supabase } = await ensureProfileAndClient();

  const [friends, pending] = await Promise.all([
    getFriendProfiles(supabase, user.id),
    getPendingFriendRequests(supabase, user.id),
  ]);

  // Same color per person as in their groups.
  const colors = await loadMemberColorIndexes(supabase, [
    ...friends.map((friend) => friend.id),
    ...pending.incoming.map((request) => request.requester.id),
    ...pending.outgoing.map((request) => request.addressee.id),
  ]);
  const withColor = <T extends { id: string }>(profile: T) => ({ ...profile, color_index: colors.get(profile.id) });

  const initialState: AddFriendFormState = {
    error: null,
    success: null,
    values: {
      identifier: '',
    },
  };

  return (
    <FriendsClient
      locale={locale}
      initialState={initialState}
      incomingRequests={pending.incoming.map((request) => ({ ...request, requester: withColor(request.requester) }))}
      outgoingRequests={pending.outgoing.map((request) => ({ ...request, addressee: withColor(request.addressee) }))}
      friends={friends.map(withColor)}
    />
  );
}
