import 'server-only';

import { after } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resolveLocale, type Locale } from '@/lib/i18n/shared';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { displayName, formatCurrency } from '@/lib/utils';
import { sendEmails, type Email } from './send';
import {
  expenseCreatedEmail,
  friendAcceptedEmail,
  friendRequestEmail,
  settlementRecordedEmail,
  type RenderedEmail,
} from './templates';

const DUMMY_EMAIL_SUFFIX = '@dummy.split2.local';
const FALLBACK_LOCALE: Locale = 'es';

export type EmailProfile = {
  id: string;
  email: string;
  name: string;
  locale: Locale;
  /** False for placeholder members and people who turned email notifications off. */
  canEmail: boolean;
};

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  is_dummy?: boolean | null;
  email_notifications?: boolean | null;
  preferred_locale?: string | null;
};

/**
 * Runs an email job after the response is sent, so server actions don't wait on Resend.
 * Failures are logged and never surface to the person who triggered them.
 */
export function queueEmailJob(label: string, job: () => Promise<void>) {
  after(async () => {
    try {
      await job();
    } catch (error) {
      console.error(`[email] ${label} failed`, error);
    }
  });
}

export async function loadEmailProfiles(
  admin: SupabaseClient,
  userIds: string[],
): Promise<Map<string, EmailProfile>> {
  const ids = [...new Set(userIds)].filter(Boolean);
  const result = new Map<string, EmailProfile>();
  if (ids.length === 0) {
    return result;
  }

  let rows: ProfileRow[] | null = null;
  const full = await admin
    .from('profiles')
    .select('id, email, full_name, is_dummy, email_notifications, preferred_locale')
    .in('id', ids);

  if (full.error) {
    // Migration 031 not applied yet: fall back to the base columns (everyone opted in).
    const base = await admin.from('profiles').select('id, email, full_name, is_dummy').in('id', ids);
    if (base.error) {
      throw new Error(`Could not load profiles: ${base.error.message}`);
    }
    rows = base.data as ProfileRow[];
  } else {
    rows = full.data as ProfileRow[];
  }

  for (const row of rows ?? []) {
    const email = String(row.email ?? '').trim();
    const isPlaceholder = Boolean(row.is_dummy) || email.toLowerCase().endsWith(DUMMY_EMAIL_SUFFIX);
    result.set(row.id, {
      id: row.id,
      email,
      name: displayName({ full_name: row.full_name, email, is_dummy: row.is_dummy }),
      locale: row.preferred_locale ? resolveLocale(row.preferred_locale) : FALLBACK_LOCALE,
      canEmail: Boolean(email) && !isPlaceholder && row.email_notifications !== false,
    });
  }

  return result;
}

/** Members who joined the group and haven't left it (pending invites are skipped). */
export async function loadActiveMemberIds(admin: SupabaseClient, groupId: string) {
  type MemberRow = { user_id: string; invited_at: string | null; accepted_at: string | null; left_at?: string | null };
  let rows: MemberRow[] | null = null;

  const withLeftAt = await admin
    .from('group_members')
    .select('user_id, invited_at, accepted_at, left_at')
    .eq('group_id', groupId);

  if (withLeftAt.error) {
    const base = await admin
      .from('group_members')
      .select('user_id, invited_at, accepted_at')
      .eq('group_id', groupId);
    if (base.error) {
      throw new Error(`Could not load group members: ${base.error.message}`);
    }
    rows = base.data as MemberRow[];
  } else {
    rows = withLeftAt.data as MemberRow[];
  }

  return new Set(
    (rows ?? [])
      .filter((row) => !row.left_at && !(row.invited_at && !row.accepted_at))
      .map((row) => row.user_id),
  );
}

export async function loadGroupName(admin: SupabaseClient, groupId: string) {
  const { data } = await admin.from('groups').select('name').eq('id', groupId).maybeSingle();
  return (data?.name as string | undefined) ?? 'Split2';
}

function toEmail(profile: EmailProfile, rendered: RenderedEmail): Email {
  return { to: profile.email, ...rendered };
}

async function deliver(label: string, emails: Email[]) {
  const result = await sendEmails(emails);
  if (result.error) {
    console.error(`[email] ${label}: sent ${result.sent}/${emails.length}: ${result.error}`);
  }
}

/* ------------------------------------------------------------------------------------------ */

export function notifyExpenseCreated(params: {
  appUrl: string;
  groupId: string;
  expenseId: string;
  actorId: string;
}) {
  queueEmailJob('expense created', async () => {
    const admin = createSupabaseAdminClient();

    const { data: expense, error } = await admin
      .from('expenses')
      .select(
        'id, title, total_amount_cents, currency, paid_by, is_itemized, unassigned_amount_cents, participants:expense_participants (user_id, share_amount_cents)',
      )
      .eq('id', params.expenseId)
      .maybeSingle();

    if (error || !expense) {
      throw new Error(`Could not load expense ${params.expenseId}: ${error?.message ?? 'not found'}`);
    }

    const participants = (expense.participants ?? []) as Array<{ user_id: string; share_amount_cents: number }>;
    const shareByUser = new Map(participants.map((p) => [p.user_id, p.share_amount_cents]));
    const hasUnassignedItems = Boolean(expense.is_itemized) && Number(expense.unassigned_amount_cents) > 0;

    const [activeMembers, groupName] = await Promise.all([
      loadActiveMemberIds(admin, params.groupId),
      loadGroupName(admin, params.groupId),
    ]);

    // Everyone with a share, plus the payer; for receipts with unclaimed items, the whole group.
    const recipientIds = new Set<string>([...shareByUser.keys(), String(expense.paid_by)]);
    if (hasUnassignedItems) {
      for (const memberId of activeMembers) recipientIds.add(memberId);
    }
    recipientIds.delete(params.actorId);

    const profiles = await loadEmailProfiles(admin, [...recipientIds, params.actorId, String(expense.paid_by)]);
    const actor = profiles.get(params.actorId);
    const payer = profiles.get(String(expense.paid_by));
    const currency = String(expense.currency);
    const expenseUrl = `${params.appUrl}/app/groups/${params.groupId}/expenses/${expense.id}`;

    const emails: Email[] = [];
    for (const recipientId of recipientIds) {
      const recipient = profiles.get(recipientId);
      if (!recipient?.canEmail || !activeMembers.has(recipientId)) continue;

      const shareCents = shareByUser.get(recipientId);
      emails.push(
        toEmail(
          recipient,
          expenseCreatedEmail({
            locale: recipient.locale,
            appUrl: params.appUrl,
            actorName: actor?.name ?? 'Split2',
            groupName,
            expenseTitle: String(expense.title),
            total: formatCurrency(Number(expense.total_amount_cents), currency),
            paidByName: payer?.name ?? '—',
            recipientPaid: recipientId === expense.paid_by,
            share: shareCents && shareCents > 0 ? formatCurrency(shareCents, currency) : null,
            hasUnassignedItems,
            expenseUrl,
          }),
        ),
      );
    }

    await deliver('expense created', emails);
  });
}

export function notifySettlementRecorded(params: {
  appUrl: string;
  groupId: string;
  actorId: string;
  payerId: string;
  receiverId: string;
  amountCents: number;
  currency: string;
  note: string | null;
}) {
  queueEmailJob('settlement recorded', async () => {
    const admin = createSupabaseAdminClient();
    const [profiles, groupName] = await Promise.all([
      loadEmailProfiles(admin, [params.actorId, params.payerId, params.receiverId]),
      loadGroupName(admin, params.groupId),
    ]);

    const amount = formatCurrency(params.amountCents, params.currency);
    const groupUrl = `${params.appUrl}/app/groups/${params.groupId}`;
    const actorName = profiles.get(params.actorId)?.name ?? 'Split2';

    const emails: Email[] = [];
    for (const recipientId of [params.receiverId, params.payerId]) {
      if (recipientId === params.actorId) continue;
      const recipient = profiles.get(recipientId);
      if (!recipient?.canEmail) continue;

      const recipientIsReceiver = recipientId === params.receiverId;
      const counterpartId = recipientIsReceiver ? params.payerId : params.receiverId;
      emails.push(
        toEmail(
          recipient,
          settlementRecordedEmail({
            locale: recipient.locale,
            appUrl: params.appUrl,
            recipientIsReceiver,
            actorName,
            counterpartName: profiles.get(counterpartId)?.name ?? '—',
            groupName,
            amount,
            note: params.note,
            groupUrl,
          }),
        ),
      );
    }

    await deliver('settlement recorded', emails);
  });
}

export function notifyFriendRequest(params: { appUrl: string; requesterId: string; addresseeId: string }) {
  queueEmailJob('friend request', async () => {
    const admin = createSupabaseAdminClient();
    const profiles = await loadEmailProfiles(admin, [params.requesterId, params.addresseeId]);
    const addressee = profiles.get(params.addresseeId);
    if (!addressee?.canEmail) return;

    await deliver('friend request', [
      toEmail(
        addressee,
        friendRequestEmail({
          locale: addressee.locale,
          appUrl: params.appUrl,
          requesterName: profiles.get(params.requesterId)?.name ?? 'Split2',
        }),
      ),
    ]);
  });
}

export function notifyFriendAccepted(params: { appUrl: string; accepterId: string; requesterId: string }) {
  queueEmailJob('friend accepted', async () => {
    const admin = createSupabaseAdminClient();
    const profiles = await loadEmailProfiles(admin, [params.accepterId, params.requesterId]);
    const requester = profiles.get(params.requesterId);
    if (!requester?.canEmail) return;

    await deliver('friend accepted', [
      toEmail(
        requester,
        friendAcceptedEmail({
          locale: requester.locale,
          appUrl: params.appUrl,
          accepterName: profiles.get(params.accepterId)?.name ?? 'Split2',
        }),
      ),
    ]);
  });
}
