'use server';

import { getAppBaseUrl } from '@/lib/app-url';
import { ensureProfileAndClient } from '@/lib/auth';
import { loadActiveMemberIds, loadEmailProfiles } from '@/lib/email/notify';
import { emailEnabled, sendEmails } from '@/lib/email/send';
import { balanceReminderEmail } from '@/lib/email/templates';
import { getGroup, getGroupBalanceSummary } from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { tx } from '@/lib/i18n/shared';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { formatCurrency } from '@/lib/utils';

export type BalanceReminderResult = { success: boolean; message: string };

/** One reminder per person, per group, per this many hours. */
const REMINDER_COOLDOWN_HOURS = 20;

/**
 * Emails a group member who owes the current user, reminding them of the balance.
 * The amount is recomputed on the server from the group's ledger; nothing from the
 * client is trusted beyond which member to remind.
 */
export async function sendBalanceReminderAction(
  groupId: string,
  debtorId: string,
): Promise<BalanceReminderResult> {
  const locale = await getRequestLocale();
  const fail = (en: string, es: string) => ({ success: false, message: tx(locale, en, es) });

  const { user, supabase } = await ensureProfileAndClient();
  const group = await getGroup(supabase, groupId).catch(() => null);
  if (!group) {
    return fail('Group not found.', 'No se encontró el grupo.');
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return fail('Email service is not configured.', 'El servicio de correo no está configurado.');
  }

  const activeMembers = await loadActiveMemberIds(admin, groupId);
  if (!activeMembers.has(user.id) || !activeMembers.has(debtorId)) {
    return fail('That person is not an active member of this group.', 'Esa persona no es miembro activo del grupo.');
  }

  const summary = await getGroupBalanceSummary(supabase, groupId, group.calculation_mode ?? 'normal');
  const statement = summary.statements.find(
    (entry) => entry.fromUserId === debtorId && entry.toUserId === user.id,
  );
  if (!statement || statement.amountCents <= 0) {
    return fail("They don't owe you anything right now.", 'Esa persona no te debe nada ahora.');
  }

  const profiles = await loadEmailProfiles(admin, [user.id, debtorId]);
  const debtor = profiles.get(debtorId);
  if (!debtor?.canEmail) {
    return fail(
      "This person can't receive emails (placeholder member or notifications turned off).",
      'Esta persona no puede recibir correos (miembro temporal o avisos desactivados).',
    );
  }

  const since = new Date(Date.now() - REMINDER_COOLDOWN_HOURS * 60 * 60 * 1000).toISOString();
  const recent = await admin
    .from('balance_reminders')
    .select('id')
    .eq('group_id', groupId)
    .eq('sender_id', user.id)
    .eq('recipient_id', debtorId)
    .gte('created_at', since)
    .limit(1);

  if (recent.error) {
    console.error('[email] balance reminder lookup failed', recent.error.message);
    return fail('Reminders are not set up yet.', 'Los recordatorios todavía no están configurados.');
  }
  if ((recent.data ?? []).length > 0) {
    return fail(
      'You already reminded them today. Try again tomorrow.',
      'Ya le recordaste hoy. Puedes volver a intentarlo mañana.',
    );
  }

  const appUrl = await getAppBaseUrl();
  if (!appUrl) {
    return fail('Could not work out the app URL.', 'No se pudo determinar la URL de la app.');
  }

  const currency = group.default_currency || 'USD';
  const rendered = balanceReminderEmail({
    locale: debtor.locale,
    appUrl,
    senderName: profiles.get(user.id)?.name ?? 'Split2',
    groupName: group.name,
    amount: formatCurrency(statement.amountCents, currency),
    settleUrl: `${appUrl}/app/groups/${groupId}/settlements/new`,
  });

  const sent = await sendEmails([{ to: debtor.email, ...rendered }]);
  if (sent.error) {
    return fail('The email could not be sent. Try again later.', 'No se pudo enviar el correo. Intenta más tarde.');
  }

  const { error: logError } = await admin.from('balance_reminders').insert({
    group_id: groupId,
    sender_id: user.id,
    recipient_id: debtorId,
    amount_cents: statement.amountCents,
    currency: currency.toUpperCase().slice(0, 3),
  });
  if (logError) {
    console.error('[email] could not log balance reminder', logError.message);
  }

  return {
    success: true,
    message: emailEnabled()
      ? tx(locale, `Reminder sent to ${debtor.name}.`, `Recordatorio enviado a ${debtor.name}.`)
      : tx(locale, 'Reminder logged (email is in test mode).', 'Recordatorio registrado (correo en modo prueba).'),
  };
}
