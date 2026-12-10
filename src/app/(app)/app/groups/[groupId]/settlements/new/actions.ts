'use server';

import { revalidatePath } from 'next/cache';
import { buildActionResult, type ActionResult } from '@/lib/action-result';
import { ensureProfile } from '@/lib/auth';
import { getGroupMembers } from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { translateMessage, resolveLocale } from '@/lib/i18n/shared';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toCents } from '@/lib/utils';
import { createSettlementSchema } from '@/lib/validation';
import { getAppBaseUrl } from '@/lib/app-url';
import { notifySettlementRecorded } from '@/lib/email/notify';

export type CreateSettlementFormValues = {
  amount: string;
  currency: string;
  settledOn: string;
  payerId: string;
  receiverId: string;
  note: string;
};
export type CreateSettlementFormState = ActionResult<CreateSettlementFormValues>;

export async function createSettlementAction(
  _prevState: CreateSettlementFormState,
  formData: FormData,
): Promise<CreateSettlementFormState> {
  const requestLocale = await getRequestLocale();
  const formLocale = formData.get('locale');
  const locale = formLocale ? resolveLocale(String(formLocale)) : requestLocale;
  const rawValues = {
    amount: String(formData.get('amount') ?? ''),
    currency: String(formData.get('currency') ?? 'MXN'),
    settledOn: String(formData.get('settledOn') ?? ''),
    payerId: String(formData.get('payerId') ?? ''),
    receiverId: String(formData.get('receiverId') ?? ''),
    note: String(formData.get('note') ?? ''),
  };

  const validated = createSettlementSchema.safeParse({
    groupId: formData.get('groupId'),
    amount: rawValues.amount,
    currency: rawValues.currency,
    settledOn: rawValues.settledOn,
    payerId: rawValues.payerId,
    receiverId: rawValues.receiverId,
    note: rawValues.note || undefined,
  });

  if (!validated.success) {
    return buildActionResult({
      success: false,
      message: translateMessage(
        validated.error.issues[0]?.message ?? 'Invalid settlement form.',
        locale,
      ),
      values: rawValues,
    });
  }

  if (validated.data.payerId === validated.data.receiverId) {
    return buildActionResult({
      success: false,
      message: translateMessage('Payer and receiver must be different users.', locale),
      values: rawValues,
    });
  }

  const user = await ensureProfile();
  const supabase = await createSupabaseServerClient();
  const groupId = validated.data.groupId;
  const amountCents = toCents(validated.data.amount);

  if (!amountCents) {
    return buildActionResult({
      success: false,
      message: translateMessage('Amount must be greater than 0.', locale),
      values: rawValues,
    });
  }

  const members = await getGroupMembers(supabase, groupId);
  const memberIds = new Set(members.map((member) => member.user_id));

  if (!memberIds.has(validated.data.payerId) || !memberIds.has(validated.data.receiverId)) {
    return buildActionResult({
      success: false,
      message: translateMessage('Payer and receiver must belong to this group.', locale),
      values: rawValues,
    });
  }

  const { error } = await supabase.from('settlements').insert({
    group_id: groupId,
    payer_id: validated.data.payerId,
    receiver_id: validated.data.receiverId,
    amount_cents: amountCents,
    currency: validated.data.currency.toUpperCase(),
    settled_on: validated.data.settledOn,
    note: validated.data.note || null,
    created_by: user.id,
  });

  if (error) {
    return buildActionResult({
      success: false,
      message: error.message.includes('row-level security policy')
        ? translateMessage("You're not authorized to do this.", locale)
        : error.message,
      values: rawValues,
    });
  }

  const appUrl = await getAppBaseUrl();
  if (appUrl) {
    notifySettlementRecorded({
      appUrl,
      groupId,
      actorId: user.id,
      payerId: validated.data.payerId,
      receiverId: validated.data.receiverId,
      amountCents,
      currency: validated.data.currency.toUpperCase(),
      note: validated.data.note || null,
    });
  }

  revalidatePath(`/app/groups/${groupId}`);
  return buildActionResult({
    success: true,
    message: translateMessage('Settlement recorded successfully.', locale),
    values: rawValues,
    redirectTo: `/app/groups/${groupId}`,
  });
}
