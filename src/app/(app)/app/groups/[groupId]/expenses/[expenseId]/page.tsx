import {
  RiArrowDownSLine,
  RiCloseLine,
  RiEditLine,
  RiFileList3Line,
  RiHand,
  RiTeamLine,
} from '@remixicon/react';
import { MemberAvatar } from '@/components/member-avatar';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/page-header';
import { BackLink, LinkButton } from '@/components/ui/link-button';
import { Alert, Card, CardHeader, DetailItem, EventTag } from '@/components/ui/surface';
import { ensureProfileAndClient } from '@/lib/auth';
import { getGroupMembers } from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { tx } from '@/lib/i18n/shared';
import { formatCurrency, formatDate, formatMemberLabel } from '@/lib/utils';
import { claimExpenseItemAction, unclaimExpenseItemAction } from './itemized-actions';

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ groupId: string; expenseId: string }>;
}) {
  const locale = await getRequestLocale();
  const { user, supabase } = await ensureProfileAndClient();
  const { groupId, expenseId } = await params;
  const members = await getGroupMembers(supabase, groupId);
  const memberMap = new Map(
    members.map((member) => [member.user_id, formatMemberLabel(member.profiles, locale)]),
  );
  const colorByUser = new Map(members.map((member) => [member.user_id, member.color_index]));

  const { data: expense, error } = await supabase
    .from('expenses')
    .select(
      `
      id,
      title,
      description,
      is_itemized,
      itemization_status,
      assigned_amount_cents,
      unassigned_amount_cents,
      total_amount_cents,
      subtotal_amount_cents,
      tip_percentage,
      tip_amount_cents,
      delivery_fee_cents,
      created_by,
      event:expense_events!expenses_event_id_fkey (
        id,
        name,
        color
      ),
      currency,
      expense_date,
      paid_by,
      split_type,
      created_at,
      participants:expense_participants (
        user_id,
        base_share_amount_cents,
        share_amount_cents,
        share_percentage,
        input_amount_cents
      ),
      items:expense_items (
        id,
        name,
        unit_amount_cents,
        quantity,
        line_total_cents,
        is_shared,
        notes,
        sort_order
      )
    `,
    )
    .eq('group_id', groupId)
    .eq('id', expenseId)
    .single();

  if (error || !expense) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <BackLink href={`/app/groups/${groupId}`}>{tx(locale, 'Back to group', 'Volver al grupo')}</BackLink>
        <Alert tone="error">
          {tx(locale, 'Expense not found or you do not have access.', 'No se encontró el gasto o no tienes acceso.')}
        </Alert>
      </div>
    );
  }

  const hasTip = (expense.tip_amount_cents ?? 0) > 0 && Number(expense.tip_percentage ?? 0) > 0;
  const hasDeliveryFee = (expense.delivery_fee_cents ?? 0) > 0;
  const expenseEvent = Array.isArray(expense.event) ? expense.event[0] ?? null : expense.event;
  const participantShareDetail = (participant: {
    base_share_amount_cents: number;
    share_amount_cents: number;
  }) => {
    const base = participant.base_share_amount_cents ?? participant.share_amount_cents;
    const extra = participant.share_amount_cents - base;
    const detailParts: string[] = [
      `${tx(locale, 'Share', 'Parte')}: ${formatCurrency(base, expense.currency)}`,
    ];

    if (extra > 0) {
      if (hasTip && hasDeliveryFee) {
        detailParts.push(`${formatCurrency(extra, expense.currency)} ${tx(locale, 'tip/fee', 'propina/cargo')}`);
      } else if (hasTip) {
        detailParts.push(`${formatCurrency(extra, expense.currency)} ${tx(locale, 'tip', 'propina')}`);
      } else if (hasDeliveryFee) {
        detailParts.push(`${formatCurrency(extra, expense.currency)} ${tx(locale, 'delivery fee', 'cargo de envío')}`);
      }
    }

    return detailParts.join(' + ');
  };
  const assignedFromParticipants = (expense.participants ?? []).reduce(
    (acc: number, participant: { share_amount_cents: number }) => acc + participant.share_amount_cents,
    0,
  );
  const roundingDeltaFromParticipants = expense.is_itemized
    ? Math.max(expense.total_amount_cents - assignedFromParticipants, 0)
    : 0;
  const unassignedForStatus = expense.is_itemized
    ? Math.max(
      expense.unassigned_amount_cents
      ?? Math.max(expense.total_amount_cents - assignedFromParticipants, 0),
      0,
    )
    : 0;
  const assignedForStatus = expense.is_itemized
    ? Math.max(expense.total_amount_cents - unassignedForStatus, 0)
    : assignedFromParticipants;
  const derivedItemizationStatus = !expense.is_itemized
    ? 'not_itemized'
    : assignedForStatus <= 0
      ? 'open'
      : unassignedForStatus <= 0
        ? 'fully_assigned'
        : 'partially_assigned';
  const splitTypeLabel = (() => {
    switch (expense.split_type) {
      case 'equal':
        return tx(locale, 'Equal', 'Igual');
      case 'custom':
        return tx(locale, 'Custom', 'Personalizado');
      case 'percentage':
        return tx(locale, 'Percentage', 'Porcentaje');
      default:
        return expense.split_type;
    }
  })();
  const itemizedStatusLabels = {
    not_itemized: tx(locale, 'Not itemized', 'No itemizado'),
    open: tx(locale, 'Open', 'Abierto'),
    partially_assigned: tx(locale, 'Partially assigned', 'Parcialmente asignado'),
    fully_assigned: tx(locale, 'Fully assigned', 'Completamente asignado'),
  } as const;
  const itemizedStatusLabel = itemizedStatusLabels[derivedItemizationStatus];
  const items = ((expense.items as Array<{
    id: string;
    name: string;
    unit_amount_cents: number;
    quantity: number;
    line_total_cents: number;
    is_shared: boolean;
    notes: string | null;
    sort_order: number;
  }>) ?? []).sort((a, b) => a.sort_order - b.sort_order);
  const itemIds = items.map((item) => item.id);
  const claimersByItemId = new Map<string, string[]>();

  if (itemIds.length > 0) {
    const { data: claimRows, error: claimRowsError } = await supabase
      .from('expense_item_claims')
      .select('expense_item_id, user_id')
      .in('expense_item_id', itemIds);

    if (claimRowsError) {
      throw new Error(`Could not load item claims: ${claimRowsError.message}`);
    }

    for (const row of (claimRows ?? []) as Array<{ expense_item_id: string; user_id: string }>) {
      const claimers = claimersByItemId.get(row.expense_item_id) ?? [];
      claimers.push(row.user_id);
      claimersByItemId.set(row.expense_item_id, claimers);
    }
  }

  const currentMembership = members.find((member) => member.user_id === user.id);
  const canEditExpense = expense.created_by === user.id || currentMembership?.role === 'owner';
  const isGlobalEqualItemizedSplit = (() => {
    if (!expense.is_itemized || items.length === 0) {
      return false;
    }
    if (!items.every((item) => item.is_shared)) {
      return false;
    }
    const firstClaimers = [...new Set(claimersByItemId.get(items[0].id) ?? [])].sort();
    if (firstClaimers.length === 0) {
      return false;
    }

    const serialized = firstClaimers.join(',');
    return items.every((item) => {
      const claimers = [...new Set(claimersByItemId.get(item.id) ?? [])].sort();
      return claimers.join(',') === serialized;
    });
  })();
  const showGlobalEqualRoundingNote = isGlobalEqualItemizedSplit
    && unassignedForStatus === 0
    && roundingDeltaFromParticipants > 0;
  const getParticipantItemizedLines = (participantUserId: string) => {
    return items.flatMap((item) => {
      const claimantIds = [...new Set(claimersByItemId.get(item.id) ?? [])].sort();
      if (!claimantIds.includes(participantUserId)) {
        return [];
      }

      if (!item.is_shared) {
        return [{
          itemId: item.id,
          name: item.name,
          notes: item.notes,
          quantity: item.quantity,
          isShared: false,
          claimantCount: 1,
          amountCents: item.line_total_cents,
        }];
      }

      const count = claimantIds.length;
      if (count <= 0) {
        return [];
      }

      const baseShare = Math.floor(item.line_total_cents / count);
      const remainder = item.line_total_cents - (baseShare * count);
      const index = claimantIds.indexOf(participantUserId);
      const amountCents = baseShare + (index >= 0 && index < remainder ? 1 : 0);

      return [{
        itemId: item.id,
        name: item.name,
        notes: item.notes,
        quantity: item.quantity,
        isShared: true,
        claimantCount: count,
        amountCents,
      }];
    });
  };

  const statusChipColor = {
    not_itemized: 'neutral',
    open: 'rose',
    partially_assigned: 'yellow',
    fully_assigned: 'lime',
  } as const;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        backHref={`/app/groups/${groupId}`}
        backLabel={tx(locale, 'Back to group', 'Volver al grupo')}
        title={expense.title}
        description={expense.description || tx(locale, 'No description', 'Sin descripción')}
        eyebrow={expenseEvent ? <EventTag name={expenseEvent.name} color={expenseEvent.color} /> : undefined}
        actions={canEditExpense ? (
          <LinkButton
            href={`/app/groups/${groupId}/expenses/${expenseId}/edit`}
            variant="secondary"
            leadingIcon={RiEditLine}
          >
            {tx(locale, 'Edit expense', 'Editar gasto')}
          </LinkButton>
        ) : undefined}
      />

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-body-medium text-text-secondary">{tx(locale, 'Total', 'Total')}</p>
            <p className="text-display-4-semibold tabular-nums text-text-primary">
              {formatCurrency(expense.total_amount_cents, expense.currency)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip variant="caption" color="neutral">{splitTypeLabel}</Chip>
            {expense.is_itemized ? (
              <Chip variant="caption" color={statusChipColor[derivedItemizationStatus]}>{itemizedStatusLabel}</Chip>
            ) : null}
          </div>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-4 border-t border-separator-border pt-5 sm:grid-cols-3">
          <DetailItem label={tx(locale, 'Date', 'Fecha')}>{formatDate(expense.expense_date, locale)}</DetailItem>
          <DetailItem label={tx(locale, 'Paid by', 'Pagado por')}>
            {memberMap.get(expense.paid_by) || tx(locale, 'Unknown', 'Desconocido')}
          </DetailItem>
          <DetailItem label={tx(locale, 'Split type', 'Tipo de división')}>{splitTypeLabel}</DetailItem>
          {hasTip ? (
            <DetailItem label={tx(locale, 'Total without tip', 'Total sin propina')}>
              {formatCurrency(expense.subtotal_amount_cents ?? expense.total_amount_cents, expense.currency)}
            </DetailItem>
          ) : null}
          {hasTip ? (
            <DetailItem label={tx(locale, 'Tip', 'Propina')}>
              {formatCurrency(expense.tip_amount_cents ?? 0, expense.currency)} ({expense.tip_percentage ?? 0}%)
            </DetailItem>
          ) : null}
          {hasDeliveryFee ? (
            <DetailItem label={tx(locale, 'Delivery fee', 'Cargo de envío')}>
              {formatCurrency(expense.delivery_fee_cents ?? 0, expense.currency)}
            </DetailItem>
          ) : null}
          {expense.is_itemized ? (
            <>
              <DetailItem label={tx(locale, 'Itemized status', 'Estado de itemización')}>{itemizedStatusLabel}</DetailItem>
              <DetailItem label={tx(locale, 'Assigned total', 'Total asignado')}>
                {formatCurrency(assignedForStatus, expense.currency)}
              </DetailItem>
              <DetailItem label={tx(locale, 'Unassigned total', 'Total sin asignar')}>
                <span className={unassignedForStatus > 0 ? 'text-status-yellow-text' : undefined}>
                  {formatCurrency(unassignedForStatus, expense.currency)}
                </span>
              </DetailItem>
            </>
          ) : null}
        </dl>

        {expense.is_itemized && expense.total_amount_cents > 0 ? (
          <div className="mt-5">
            <div className="h-2 overflow-hidden rounded-full bg-chart-track">
              <div
                className="h-full rounded-full bg-button-primary transition-[width] duration-500"
                style={{ width: `${Math.min(100, Math.round((assignedForStatus / expense.total_amount_cents) * 100))}%` }}
              />
            </div>
            <p className="mt-1.5 text-caption-1-medium text-text-tertiary">
              {Math.min(100, Math.round((assignedForStatus / expense.total_amount_cents) * 100))}% {tx(locale, 'assigned', 'asignado')}
            </p>
          </div>
        ) : null}

        {showGlobalEqualRoundingNote ? (
          <Alert tone="warning" className="mt-4">
            {tx(
              locale,
              'Equal split rounding applied; remaining cents are ignored to keep shares equal.',
              'Se aplicó redondeo en la división igual; los centavos restantes se ignoran para mantener partes iguales.',
            )}
          </Alert>
        ) : null}
      </Card>

      {expense.is_itemized ? (
        <Card>
          <CardHeader
            icon={RiFileList3Line}
            title={tx(locale, 'Itemized receipt', 'Ticket itemizado')}
            description={tx(
              locale,
              'Only claimed amounts are included in balances. Unassigned amounts stay visible until claimed.',
              'Solo los montos reclamados se incluyen en balances. Los montos sin asignar permanecen visibles hasta ser reclamados.',
            )}
          />
          {items.length === 0 ? (
            <p className="mt-4 text-body-regular text-text-secondary">{tx(locale, 'No line items yet.', 'Aún no hay artículos.')}</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-separator-border">
              {items.map((item) => {
                const claimantIds = [...new Set(claimersByItemId.get(item.id) ?? [])];
                const claimedByCurrentUser = claimantIds.includes(user.id);
                const canClaim =
                  item.is_shared || claimantIds.length === 0 || claimedByCurrentUser;
                const claimAction = claimExpenseItemAction.bind(
                  null,
                  groupId,
                  expenseId,
                  item.id,
                );
                const unclaimAction = unclaimExpenseItemAction.bind(
                  null,
                  groupId,
                  expenseId,
                  item.id,
                );

                return (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-body-semibold text-text-primary">{item.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-caption-1-medium tabular-nums text-text-secondary">
                          {formatCurrency(item.unit_amount_cents, expense.currency)} × {item.quantity}
                        </span>
                        <Chip variant="caption" color={item.is_shared ? 'cyan' : 'neutral'}>
                          {item.is_shared ? tx(locale, 'Shared', 'Compartido') : tx(locale, 'Single', 'Individual')}
                        </Chip>
                      </div>
                      {item.notes ? <p className="mt-1 text-caption-1-regular text-text-secondary">{item.notes}</p> : null}
                      <p className="mt-1 text-caption-1-medium text-text-tertiary">
                        {claimantIds.length === 0
                          ? tx(locale, 'Unclaimed', 'Sin reclamar')
                          : `${tx(locale, 'Claimed by', 'Reclamado por')} ${claimantIds
                              .map((userId) => memberMap.get(userId) || tx(locale, 'Unknown', 'Desconocido'))
                              .join(', ')}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <p className="text-body-semibold tabular-nums text-text-primary">
                        {formatCurrency(item.line_total_cents, expense.currency)}
                      </p>
                      {claimedByCurrentUser ? (
                        <form action={unclaimAction}>
                          <Button type="submit" variant="secondary" size="xs" leadingIcon={RiCloseLine}>
                            {tx(locale, 'Remove my claim', 'Quitar mi reclamo')}
                          </Button>
                        </form>
                      ) : canClaim ? (
                        <form action={claimAction}>
                          <Button type="submit" variant="primary" size="xs" leadingIcon={RiHand}>
                            {tx(locale, 'Claim item', 'Reclamar artículo')}
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : null}

      <Card>
        <CardHeader icon={RiTeamLine} title={tx(locale, 'Participants', 'Participantes')} />
        {expense.participants.length === 0 ? (
          <p className="mt-4 text-body-regular text-text-secondary">
            {expense.is_itemized
              ? tx(locale, 'No assigned participants yet. Claims will appear here.', 'Aún no hay participantes asignados. Los reclamos aparecerán aquí.')
              : tx(locale, 'No participant shares found.', 'No se encontraron participaciones.')}
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {expense.participants.map(
              (participant: {
                user_id: string;
                base_share_amount_cents: number;
                share_amount_cents: number;
                share_percentage: number | null;
              }) => {
                const participantLines = expense.is_itemized
                  ? getParticipantItemizedLines(participant.user_id)
                  : [];
                const participantItemsSubtotal = participantLines.reduce(
                  (sum, line) => sum + line.amountCents,
                  0,
                );
                const baseAdjustment = expense.is_itemized
                  ? (participant.base_share_amount_cents - participantItemsSubtotal)
                  : 0;
                const tipAndFeeAllocation = participant.share_amount_cents - participant.base_share_amount_cents;
                const hasDetailBreakdown = expense.is_itemized && participantLines.length > 0;
                const name = memberMap.get(participant.user_id) || tx(locale, 'Unknown', 'Desconocido');
                const summaryRow = (
                  <div className="flex items-center gap-3">
                    <MemberAvatar name={name} colorIndex={colorByUser.get(participant.user_id) ?? 0} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-semibold text-text-primary">{name}</p>
                      <p className="text-caption-1-medium text-text-secondary">
                        {participantShareDetail(participant)}
                        {participant.share_percentage !== null ? ` (${participant.share_percentage}%)` : ''}
                      </p>
                    </div>
                    <p className="shrink-0 text-body-semibold tabular-nums text-text-primary">
                      {formatCurrency(participant.share_amount_cents, expense.currency)}
                    </p>
                    {hasDetailBreakdown ? (
                      <RiArrowDownSLine aria-hidden className="event-accordion__chevron size-4 shrink-0 text-foreground-icon-tertiary" />
                    ) : null}
                  </div>
                );

                return (
                  <li key={participant.user_id} className="rounded-2xl border border-border-button-default">
                    {hasDetailBreakdown ? (
                      <details className="event-accordion">
                        <summary
                          className="cursor-pointer list-none rounded-2xl p-3 outline-none transition-colors hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                          title={tx(locale, 'Tap to view assigned items', 'Toca para ver artículos asignados')}
                        >
                          {summaryRow}
                        </summary>

                        <div className="event-accordion__content">
                          <div className="event-accordion__inner flex flex-col gap-2 border-t border-separator-border px-3 py-3">
                            <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                              {tx(locale, 'Personal receipt', 'Recibo personal')}
                            </p>
                            <ul className="flex flex-col gap-2">
                              {participantLines.map((line) => (
                                <li key={`${participant.user_id}-${line.itemId}`} className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-body-medium text-text-primary">{line.name}</p>
                                    <p className="text-caption-1-medium text-text-secondary">
                                      {line.isShared
                                        ? tx(
                                          locale,
                                          `Shared by ${line.claimantCount}`,
                                          `Compartido entre ${line.claimantCount}`,
                                        )
                                        : tx(locale, 'Individual item', 'Artículo individual')}
                                      {' · '}
                                      {tx(locale, `Qty ${line.quantity}`, `Cant ${line.quantity}`)}
                                    </p>
                                    {line.notes ? (
                                      <p className="text-caption-1-regular text-text-tertiary">{line.notes}</p>
                                    ) : null}
                                  </div>
                                  <p className="shrink-0 text-body-medium tabular-nums text-text-primary">
                                    {formatCurrency(line.amountCents, expense.currency)}
                                  </p>
                                </li>
                              ))}
                            </ul>

                            {baseAdjustment !== 0 ? (
                              <div className="flex items-center justify-between border-t border-separator-border pt-2 text-caption-1-medium text-text-secondary">
                                <span>{tx(locale, 'Itemized adjustment', 'Ajuste de itemización')}</span>
                                <span className="tabular-nums">{formatCurrency(baseAdjustment, expense.currency)}</span>
                              </div>
                            ) : null}

                            {tipAndFeeAllocation > 0 ? (
                              <div className="flex items-center justify-between text-caption-1-medium text-text-secondary">
                                <span>
                                  {hasTip && hasDeliveryFee
                                    ? tx(locale, 'Tip + delivery allocation', 'Asignación de propina + envío')
                                    : hasTip
                                      ? tx(locale, 'Tip allocation', 'Asignación de propina')
                                      : tx(locale, 'Delivery allocation', 'Asignación de envío')}
                                </span>
                                <span className="tabular-nums">{formatCurrency(tipAndFeeAllocation, expense.currency)}</span>
                              </div>
                            ) : null}

                            <div className="flex items-center justify-between border-t border-separator-border pt-2 text-body-semibold text-text-primary">
                              <span>{tx(locale, 'Participant total', 'Total del participante')}</span>
                              <span className="tabular-nums">{formatCurrency(participant.share_amount_cents, expense.currency)}</span>
                            </div>
                          </div>
                        </div>
                      </details>
                    ) : (
                      <div className="p-3">{summaryRow}</div>
                    )}
                  </li>
                );
              },
            )}
          </ul>
        )}
      </Card>
    </div>
  );
}
