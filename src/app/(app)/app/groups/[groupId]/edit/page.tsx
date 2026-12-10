import { ensureProfileAndClient } from '@/lib/auth';
import { getFriendProfiles, type FriendProfile } from '@/lib/friends';
import { getGroup, getGroupBalanceSummary, getGroupMembers } from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { redirect } from 'next/navigation';
import { EditGroupForm } from './edit-form';
import { updateGroupAction, type EditGroupFormState } from './actions';
import { SettleAllCard, type PendingDebt } from './settle-all-card';

export default async function EditGroupPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const locale = await getRequestLocale();
  const { groupId } = await params;
  const { user, supabase } = await ensureProfileAndClient();

  const [group, members, friendProfiles] = await Promise.all([
    getGroup(supabase, groupId),
    getGroupMembers(supabase, groupId),
    getFriendProfiles(supabase, user.id),
  ]);

  if (!group) {
    redirect('/app');
  }

  const profileMap = new Map<string, FriendProfile>();
  for (const friend of friendProfiles) {
    if (!friend.is_dummy) {
      profileMap.set(friend.email.toLowerCase(), friend);
    }
  }
  for (const member of members) {
    if (member.profiles?.is_dummy) {
      continue;
    }
    const email = member.profiles?.email?.toLowerCase();
    if (!email || email === user.email?.toLowerCase()) {
      continue;
    }

    if (!profileMap.has(email)) {
      profileMap.set(email, {
        id: member.user_id,
        email,
        full_name: member.profiles?.full_name ?? null,
        username: null,
        is_dummy: false,
      });
    }
  }

  const availableProfiles = [...profileMap.values()].sort((a, b) => {
    const aLabel = (a.full_name?.trim() || a.username?.trim() || a.email).toLowerCase();
    const bLabel = (b.full_name?.trim() || b.username?.trim() || b.email).toLowerCase();
    return aLabel.localeCompare(bLabel);
  });
  const profileLabel = (profile: FriendProfile) =>
    (profile.full_name?.trim() || profile.username?.trim() || profile.email).toLowerCase();

  const initialState: EditGroupFormState = {
    success: false,
    message: '',
    timestamp: 0,
    values: {
      name: group.name,
      description: group.description ?? '',
      defaultCurrency: (group.default_currency ?? 'USD') as 'USD' | 'MXN',
      calculationMode: (group.calculation_mode ?? 'normal') as 'normal' | 'reduced',
      memberEmails: members
        .filter((member) => !member.profiles?.is_dummy)
        .map((member) => member.profiles?.email?.toLowerCase())
        .filter((email): email is string => Boolean(email) && email !== user.email?.toLowerCase()),
      inviteEmails: '',
      dummyMembers: '',
    },
  };

  const dummyMembers = members.filter((member) => member.profiles?.is_dummy);
  const replacementProfiles: FriendProfile[] = [
    ...new Map(
      members
        .filter((member) => !member.profiles?.is_dummy)
        .map((member) => [
          member.user_id,
          {
            id: member.user_id,
            email: member.profiles?.email ?? '',
            full_name: member.profiles?.full_name ?? null,
            username: null,
            is_dummy: false,
          } satisfies FriendProfile,
        ]),
    ).values(),
  ].sort((a, b) => profileLabel(a).localeCompare(profileLabel(b)));

  const boundUpdate = updateGroupAction.bind(null, groupId);

  const isOwner = members.some((member) => member.user_id === user.id && member.role === 'owner');
  let pendingDebts: PendingDebt[] = [];
  if (isOwner) {
    const summary = await getGroupBalanceSummary(supabase, groupId, group.calculation_mode ?? 'normal');
    const memberById = new Map(members.map((member) => [member.user_id, member]));
    const nameOf = (userId: string) => {
      const member = memberById.get(userId);
      return member?.profiles?.full_name?.trim() || member?.profiles?.email || '?';
    };
    pendingDebts = summary.statements
      .filter((statement) => statement.amountCents > 0)
      .map((statement) => ({
        fromName: nameOf(statement.fromUserId),
        fromColor: memberById.get(statement.fromUserId)?.color_index ?? 0,
        toName: nameOf(statement.toUserId),
        toColor: memberById.get(statement.toUserId)?.color_index ?? 0,
        amountCents: statement.amountCents,
      }));
  }

  return (
    <EditGroupForm
      groupId={groupId}
      updateAction={boundUpdate}
      initialState={initialState}
      availableProfiles={availableProfiles}
      dummyMembers={dummyMembers}
      replacementProfiles={replacementProfiles}
      settleAllSlot={isOwner ? (
        <SettleAllCard
          groupId={groupId}
          pending={pendingDebts}
          currency={(group.default_currency ?? 'USD').toUpperCase()}
          locale={locale}
        />
      ) : undefined}
      locale={locale}
    />
  );
}
