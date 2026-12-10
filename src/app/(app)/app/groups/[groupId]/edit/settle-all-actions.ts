'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { ensureProfileAndClient } from '@/lib/auth';
import { getGroup, getGroupBalanceSummary, getGroupMembers } from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { tx } from '@/lib/i18n/shared';

export type SettleAllResult = {
  ok: boolean;
  message: string;
  count: number;
};

/**
 * Records one settlement per pending "who owes whom" line so every balance
 * goes to zero. On purpose this sends no email: it is a bookkeeping reset.
 */
export async function settleAllDebtsAction(groupId: string): Promise<SettleAllResult> {
  const locale = await getRequestLocale();
  const { user, supabase } = await ensureProfileAndClient();

  const [group, members] = await Promise.all([
    getGroup(supabase, groupId),
    getGroupMembers(supabase, groupId),
  ]);

  if (!group) {
    return { ok: false, count: 0, message: tx(locale, 'Group not found.', 'No se encontró el grupo.') };
  }

  const me = members.find((member) => member.user_id === user.id);
  if (me?.role !== 'owner') {
    return {
      ok: false,
      count: 0,
      message: tx(locale, 'Only the group owner can settle all debts.', 'Solo quien administra el grupo puede saldar todo.'),
    };
  }

  const summary = await getGroupBalanceSummary(supabase, groupId, group.calculation_mode ?? 'normal');
  const statements = summary.statements.filter((statement) => statement.amountCents > 0);

  if (statements.length === 0) {
    return { ok: true, count: 0, message: tx(locale, 'Everyone is already even.', 'Todos ya están a mano.') };
  }

  const batchId = randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  const currency = (group.default_currency ?? 'USD').toUpperCase();

  const { error } = await supabase.from('settlements').insert(
    statements.map((statement) => ({
      group_id: groupId,
      payer_id: statement.fromUserId,
      receiver_id: statement.toUserId,
      amount_cents: statement.amountCents,
      currency,
      settled_on: today,
      note: null,
      created_by: user.id,
      settled_via: 'settle_all',
      settle_batch_id: batchId,
    })),
  );

  if (error) {
    const missingMigration = error.message.includes('settled_via') || error.message.includes('settle_batch_id');
    return {
      ok: false,
      count: 0,
      message: missingMigration
        ? tx(
          locale,
          'This needs database migration 032. Ask the app admin to run it.',
          'Falta aplicar la migración 032 en la base de datos.',
        )
        : error.message,
    };
  }

  revalidatePath(`/app/groups/${groupId}`);
  revalidatePath('/app');

  return {
    ok: true,
    count: statements.length,
    message: tx(
      locale,
      `Done: ${statements.length} payment${statements.length === 1 ? '' : 's'} recorded. Everyone is even.`,
      `Listo: ${statements.length} pago${statements.length === 1 ? '' : 's'} registrado${statements.length === 1 ? '' : 's'}. Todos quedaron a mano.`,
    ),
  };
}
