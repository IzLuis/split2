import type { CSSProperties } from 'react';
import Link from 'next/link';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiCalendarEventLine,
  RiCheckDoubleLine,
  RiDeleteBinLine,
  RiExchangeDollarLine,
  RiFileList3Line,
  RiGroupLine,
  RiReceiptLine,
  RiSettings3Line,
  RiTeamLine,
} from '@remixicon/react';
import { MemberAvatar } from '@/components/member-avatar';
import { Chip } from '@/components/base/badges/chip';
import { Counter } from '@/components/base/badges/counter';
import { Button } from '@/components/base/buttons/button';
import { PageHeader } from '@/components/page-header';
import { LinkButton } from '@/components/ui/link-button';
import { Card, CardHeader, EmptyState, EventTag } from '@/components/ui/surface';
import { cx } from '@/utils/cx';
import { ensureProfileAndClient } from '@/lib/auth';
import {
  getGroup,
  getGroupBalanceSummary,
  getGroupMembers,
} from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { tx } from '@/lib/i18n/shared';
import { deleteEventAction } from './actions';
import { RoleBadge } from '@/components/role-badge';
import { formatCurrency, formatDate, formatMemberLabel } from '@/lib/utils';
import { LeaveGroupForm } from './leave-group-form';
import { redirect } from 'next/navigation';
import { GroupBalanceSummary } from '@/components/group-balance-summary';

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const locale = await getRequestLocale();
  const { user, supabase } = await ensureProfileAndClient();
  const { groupId } = await params;

  const group = await getGroup(supabase, groupId);
  if (!group) {
    redirect('/app');
  }
  const [members, summary] = await Promise.all([
    getGroupMembers(supabase, groupId),
    getGroupBalanceSummary(supabase, groupId, group.calculation_mode ?? 'normal'),
  ]);

  const memberMap = new Map(
    members.map((member) => [member.user_id, formatMemberLabel(member.profiles, locale)]),
  );

  const memberMapRecord = Object.fromEntries(
    members.map((member) => [member.user_id, formatMemberLabel(member.profiles, locale)]),
  );
  const colorByUser = new Map(members.map((member) => [member.user_id, member.color_index]));
  const memberColorRecord = Object.fromEntries(colorByUser);
  const colorOf = (userId: string) => colorByUser.get(userId) ?? 0;

  const ledgerExpenses = summary.expenses.map((expense) => ({
    id: expense.id,
    paidBy: expense.paid_by,
    totalAmountCents: expense.total_amount_cents,
    splits: expense.participants.map((participant) => ({
      userId: participant.user_id,
      amountCents: participant.share_amount_cents,
    })),
  }));

  const ledgerSettlements = summary.settlements.map((settlement) => ({
    payerId: settlement.payer_id,
    receiverId: settlement.receiver_id,
    amountCents: settlement.amount_cents,
  }));
  const currentMember = members.find((member) => member.user_id === user.id);
  const canEditGroup = currentMember?.role === 'owner';
  const canLeaveGroup = currentMember?.role === 'member';
  const getDerivedItemized = (expense: typeof summary.expenses[number]) => {
    const assignedFromParticipants = (expense.participants ?? []).reduce(
      (acc, participant) => acc + participant.share_amount_cents,
      0,
    );
    const unassignedForStatus = expense.is_itemized
      ? Math.max(
        expense.unassigned_amount_cents
        ?? Math.max(expense.total_amount_cents - assignedFromParticipants, 0),
        0,
      )
      : 0;

    return {
      assignedFromParticipants,
      unassignedForStatus,
    };
  };

  const unresolvedItemized = summary.expenses.filter((expense) => {
    const derived = getDerivedItemized(expense);
    return expense.is_itemized && derived.unassignedForStatus > 0;
  });
  const unresolvedItemizedMessage =
    unresolvedItemized.length === 1
      ? tx(
        locale,
        '1 itemized expense is still partially assigned. Unassigned amounts are not included in balances yet.',
        '1 gasto itemizado sigue parcialmente asignado. Los montos sin asignar todavía no se incluyen en los balances.',
      )
      : tx(
        locale,
        `${unresolvedItemized.length} itemized expenses are still partially assigned. Unassigned amounts are not included in balances yet.`,
        `${unresolvedItemized.length} gastos itemizados siguen parcialmente asignados. Los montos sin asignar todavía no se incluyen en los balances.`,
      );
  const events = (() => {
    const byEvent = new Map<
      string,
      {
        event: NonNullable<(typeof summary.expenses)[number]['event']>;
        expenses: (typeof summary.expenses)[number][];
        totalsByCurrency: Record<string, number>;
      }
    >();

    for (const expense of summary.expenses) {
      if (!expense.event) {
        continue;
      }

      const existing = byEvent.get(expense.event.id);
      const currency = expense.currency.toUpperCase();
      if (existing) {
        existing.expenses.push(expense);
        existing.totalsByCurrency[currency] =
          (existing.totalsByCurrency[currency] ?? 0) + expense.total_amount_cents;
      } else {
        byEvent.set(expense.event.id, {
          event: expense.event,
          expenses: [expense],
          totalsByCurrency: {
            [currency]: expense.total_amount_cents,
          },
        });
      }
    }

    return [...byEvent.values()].sort((a, b) => a.event.name.localeCompare(b.event.name));
  })();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        backHref="/app"
        backLabel={tx(locale, 'Back to dashboard', 'Volver al panel')}
        title={group.name}
        description={group.description || tx(locale, 'No description', 'Sin descripción')}
        eyebrow={
          <span className="inline-flex items-center gap-1.5 text-caption-1-medium text-text-secondary">
            <RiGroupLine className="size-4 text-foreground-icon-tertiary" aria-hidden />
            {members.length} {members.length === 1 ? tx(locale, 'member', 'miembro') : tx(locale, 'members', 'miembros')}
            <span aria-hidden>·</span>
            {group.default_currency || 'USD'}
          </span>
        }
        actions={
          <>
            <LinkButton href={`/app/groups/${groupId}/expenses/new`} leadingIcon={RiAddLine}>
              {tx(locale, 'Add expense', 'Agregar gasto')}
            </LinkButton>
            <LinkButton href={`/app/groups/${groupId}/settlements/new`} variant="secondary" leadingIcon={RiExchangeDollarLine}>
              {tx(locale, 'Record settlement', 'Registrar pago')}
            </LinkButton>
            {canEditGroup ? (
              <LinkButton
                href={`/app/groups/${groupId}/edit`}
                variant="secondary"
                iconOnly
                leadingIcon={RiSettings3Line}
                aria-label={tx(locale, 'Edit group', 'Editar grupo')}
                title={tx(locale, 'Edit group', 'Editar grupo')}
              />
            ) : null}
            {canLeaveGroup ? <LeaveGroupForm groupId={groupId} locale={locale} /> : null}
          </>
        }
      />

      <GroupBalanceSummary
        groupId={groupId}
        initialCalculationMode={(group.calculation_mode as 'normal' | 'reduced') ?? 'normal'}
        isOwner={canEditGroup}
        locale={locale}
        ledgerExpenses={ledgerExpenses}
        ledgerSettlements={ledgerSettlements}
        memberMap={memberMapRecord}
        memberColors={memberColorRecord}
        defaultCurrency={group.default_currency || 'USD'}
        unresolvedItemizedCount={unresolvedItemized.length}
        unresolvedItemizedMessage={unresolvedItemizedMessage}
        currentUserId={user.id}
        remindableUserIds={members
          .filter((member) => !member.profiles?.is_dummy && !(member.invited_at && !member.accepted_at))
          .map((member) => member.user_id)}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader
              icon={RiReceiptLine}
              title={tx(locale, 'Expense history', 'Historial de gastos')}
              description={summary.expenses.length > 0
                ? `${summary.expenses.length} ${summary.expenses.length === 1 ? tx(locale, 'expense', 'gasto') : tx(locale, 'expenses', 'gastos')}`
                : undefined}
            />
            {summary.expenses.length === 0 ? (
              <EmptyState
                className="mt-5"
                icon={RiReceiptLine}
                title={tx(locale, 'No expenses yet.', 'Aún no hay gastos.')}
                action={
                  <LinkButton href={`/app/groups/${groupId}/expenses/new`} size="small" leadingIcon={RiAddLine}>
                    {tx(locale, 'Add expense', 'Agregar gasto')}
                  </LinkButton>
                }
              />
            ) : (
              <ul className="animate-stagger mt-4 flex flex-col divide-y divide-separator-border">
                {summary.expenses.map((expense, expenseIndex) => {
                  const hasTip = (expense.tip_amount_cents ?? 0) > 0 && Number(expense.tip_percentage ?? 0) > 0;
                  const hasDeliveryFee = (expense.delivery_fee_cents ?? 0) > 0;
                  const derived = getDerivedItemized(expense);
                  const isForeignCurrency = expense.currency !== group.default_currency;
                  const subtitleParts = [
                    `${formatCurrency(expense.subtotal_amount_cents, expense.currency)} ${tx(locale, 'paid', 'pagado')}`,
                  ];
                  if (hasTip) {
                    subtitleParts.push(
                      `${Number(expense.tip_percentage ?? 0).toFixed(3).replace(/\.?0+$/, '')}% ${tx(locale, 'tip', 'propina')}`,
                    );
                  }
                  if (hasDeliveryFee) {
                    subtitleParts.push(
                      `${formatCurrency(expense.delivery_fee_cents ?? 0, expense.currency)} ${tx(locale, 'delivery fee', 'cargo de envío')}`,
                    );
                  }
                  return (
                    <li key={expense.id} style={{ '--i': expenseIndex } as CSSProperties}>
                      <Link
                        href={`/app/groups/${groupId}/expenses/${expense.id}`}
                        className="-mx-2 flex items-start gap-3 rounded-2xl px-2 py-3 outline-none transition-colors hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                      >
                        <span className="relative mt-0.5 shrink-0">
                          <MemberAvatar
                            name={memberMap.get(expense.paid_by) || '?'}
                            colorIndex={colorOf(expense.paid_by)}
                          />
                          <span className="absolute -bottom-1 -end-1 flex size-[18px] items-center justify-center rounded-full bg-background-primary-default shadow-xs ring-1 ring-border-button-default">
                            {expense.is_itemized ? (
                              <RiFileList3Line className="size-3 text-foreground-icon-secondary" aria-hidden />
                            ) : (
                              <RiReceiptLine className="size-3 text-foreground-icon-secondary" aria-hidden />
                            )}
                          </span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-body-semibold text-text-primary">{expense.title}</p>
                          <p className="text-caption-1-medium text-text-secondary">
                            {formatDate(expense.expense_date, locale)} · {tx(locale, 'by', 'por')} {memberMap.get(expense.paid_by) || tx(locale, 'Unknown', 'Desconocido')}
                          </p>
                          {expense.event || expense.is_itemized ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {expense.event ? <EventTag name={expense.event.name} color={expense.event.color} /> : null}
                              {expense.is_itemized ? (
                                <Chip variant="caption" color={derived.unassignedForStatus > 0 ? 'yellow' : 'lime'}>
                                  {derived.unassignedForStatus > 0
                                    ? `${tx(locale, 'Unassigned', 'Sin asignar')} ${formatCurrency(derived.unassignedForStatus, expense.currency)}`
                                    : tx(locale, 'Fully assigned', 'Completamente asignado')}
                                </Chip>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                        <div className="shrink-0 text-end">
                          <p className={cx('text-body-semibold tabular-nums', isForeignCurrency ? 'text-status-orange-text' : 'text-text-primary')}>
                            {formatCurrency(expense.total_amount_cents, expense.currency)}
                          </p>
                          {isForeignCurrency ? (
                            <Chip variant="caption" color="orange" className="mt-0.5">{expense.currency}</Chip>
                          ) : null}
                          {hasTip || hasDeliveryFee ? (
                            <p className="mt-0.5 hidden text-caption-1-regular text-text-tertiary sm:block">
                              {subtitleParts.join(' + ')}
                            </p>
                          ) : null}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              icon={RiExchangeDollarLine}
              title={tx(locale, 'Settlement history', 'Historial de pagos')}
            />
            {summary.settlements.length === 0 ? (
              <p className="mt-4 text-body-regular text-text-secondary">
                {tx(locale, 'No settlements recorded yet.', 'Aún no hay pagos registrados.')}
              </p>
            ) : (
              <ul className="animate-stagger mt-4 flex flex-col divide-y divide-separator-border">
                {summary.settlements.map((settlement, settlementIndex) => (
                  <li key={settlement.id} style={{ '--i': settlementIndex } as CSSProperties} className="flex items-start justify-between gap-3 py-3">
                    <span className="mt-0.5 flex shrink-0 items-center" aria-hidden>
                      <MemberAvatar
                        size="sm"
                        name={memberMap.get(settlement.payer_id) || '?'}
                        colorIndex={colorOf(settlement.payer_id)}
                        className="ring-2 ring-background-primary-default"
                      />
                      <MemberAvatar
                        size="sm"
                        name={memberMap.get(settlement.receiver_id) || '?'}
                        colorIndex={colorOf(settlement.receiver_id)}
                        className="-ms-1 ring-2 ring-background-primary-default"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-body-regular text-text-secondary">
                        <span className="text-body-semibold text-text-primary">{memberMap.get(settlement.payer_id) || tx(locale, 'Unknown', 'Desconocido')}</span>{' '}
                        {tx(locale, 'paid', 'pagó')}{' '}
                        <span className="text-body-semibold text-text-primary">{memberMap.get(settlement.receiver_id) || tx(locale, 'Unknown', 'Desconocido')}</span>
                      </p>
                      <p className="flex flex-wrap items-center gap-1.5 text-caption-1-medium text-text-tertiary">
                        {formatDate(settlement.settled_on, locale)}
                        {settlement.settled_via === 'settle_all' ? (
                          <Chip variant="caption" color="purple" className="gap-1">
                            <RiCheckDoubleLine className="size-3" aria-hidden />
                            {tx(locale, 'Settled all from settings', 'Saldado desde la configuración')}
                          </Chip>
                        ) : null}
                      </p>
                      {settlement.note ? <p className="mt-1 text-caption-1-regular text-text-secondary">{settlement.note}</p> : null}
                    </div>
                    <span className="shrink-0 text-body-semibold tabular-nums text-text-primary">
                      {formatCurrency(settlement.amount_cents, settlement.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader icon={RiTeamLine} title={tx(locale, 'Members', 'Miembros')} />
            <ul className="mt-4 flex flex-col gap-3">
              {members.map((member) => {
                const label = formatMemberLabel(member.profiles, locale);
                return (
                  <li key={member.user_id} className="flex items-center gap-2.5">
                    <MemberAvatar name={label} colorIndex={member.color_index} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-medium text-text-primary">{label}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        <RoleBadge role={member.role} locale={locale} />
                        {member.profiles?.is_dummy ? (
                          <Chip variant="caption" color="neutral">{tx(locale, 'Placeholder', 'Temporal')}</Chip>
                        ) : null}
                        {member.accepted_at === null ? (
                          <Chip variant="caption" color="yellow">{tx(locale, 'Pending', 'Pendiente')}</Chip>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader
              icon={RiCalendarEventLine}
              title={tx(locale, 'Events', 'Eventos')}
              description={tx(locale, 'Expenses with the same event are grouped here.', 'Los gastos con el mismo evento se agrupan aquí.')}
            />
            {events.length === 0 ? (
              <p className="mt-4 text-body-regular text-text-secondary">
                {tx(locale, 'No events yet. Add an event when creating an expense.', 'Aún no hay eventos. Agrega uno al crear un gasto.')}
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-2">
                {events.map((event) => (
                  <details
                    key={event.event.id}
                    className="event-accordion group rounded-2xl border border-border-button-default bg-background-primary-default transition-colors hover:border-border-button-hover"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: event.event.color }} aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate text-body-semibold text-text-primary">{event.event.name}</span>
                          <span className="block text-caption-1-medium text-text-secondary">
                            {Object.entries(event.totalsByCurrency)
                              .sort((a, b) => a[0].localeCompare(b[0]))
                              .map(([currency, amountCents]) => formatCurrency(amountCents, currency))
                              .join(' + ')}
                          </span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <Counter>{event.expenses.length}</Counter>
                        <RiArrowDownSLine aria-hidden className="event-accordion__chevron size-4 text-foreground-icon-tertiary" />
                      </span>
                    </summary>

                    <div className="event-accordion__content">
                      <div className="event-accordion__inner border-t border-separator-border px-3 py-3">
                        <ul className="flex flex-col gap-2">
                          {event.expenses.map((expense) => (
                            <li key={expense.id} className="flex items-center justify-between gap-3 text-body-regular">
                              <Link
                                href={`/app/groups/${groupId}/expenses/${expense.id}`}
                                className="truncate text-text-primary underline decoration-border-button-hover underline-offset-2 hover:decoration-text-primary"
                              >
                                {expense.title}
                              </Link>
                              <span className="shrink-0 tabular-nums text-text-secondary">
                                {formatCurrency(expense.total_amount_cents, expense.currency)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {canEditGroup ? (
                          <form action={deleteEventAction.bind(null, groupId, event.event.id)} className="mt-3">
                            <Button type="submit" variant="ghost" size="xs" leadingIcon={RiDeleteBinLine} className="text-text-destructive">
                              {tx(locale, 'Delete event', 'Eliminar evento')}
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
