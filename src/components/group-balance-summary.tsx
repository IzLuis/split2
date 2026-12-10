'use client';

import { useState, useTransition } from 'react';
import { calculateGroupBalances, type LedgerExpense, type LedgerSettlement } from '@/lib/domain/balances';
import { formatCurrency } from '@/lib/utils';
import { tx } from '@/lib/i18n/shared';
import { toggleGroupCalculationModeAction } from '@/app/(app)/app/groups/[groupId]/actions';
import { sendBalanceReminderAction } from '@/app/(app)/app/groups/[groupId]/reminder-actions';
import { toast } from '@/components/base/toast/toast';
import { RiArrowRightLine, RiCheckDoubleLine, RiNotification3Line, RiScales3Line } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Chip } from '@/components/base/badges/chip';
import { Switch } from '@/components/base/switch/switch';
import { Alert, Card, CardHeader } from '@/components/ui/surface';
import { cx } from '@/utils/cx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AnimatedNumber } from '@/components/animated-number';
import { MemberAvatar } from '@/components/member-avatar';

type GroupBalanceSummaryProps = {
  groupId: string;
  initialCalculationMode: 'normal' | 'reduced';
  isOwner: boolean;
  locale: 'en' | 'es';
  ledgerExpenses: LedgerExpense[];
  ledgerSettlements: LedgerSettlement[];
  memberMap: Record<string, string>;
  /** Each member's color slot (lib/member-colors). */
  memberColors: Record<string, number>;
  defaultCurrency: string;
  unresolvedItemizedCount: number;
  unresolvedItemizedMessage: string;
  currentUserId: string;
  /** Members who can get a reminder email (real, active accounts). */
  remindableUserIds: string[];
};

export function GroupBalanceSummary({
  groupId,
  initialCalculationMode,
  isOwner,
  locale,
  ledgerExpenses,
  ledgerSettlements,
  memberMap,
  memberColors,
  defaultCurrency,
  unresolvedItemizedCount,
  unresolvedItemizedMessage,
  currentUserId,
  remindableUserIds,
}: GroupBalanceSummaryProps) {
  const [mode, setMode] = useState<'normal' | 'reduced'>(initialCalculationMode);
  const reduceMotion = useReducedMotion();
  const [isPending, startTransition] = useTransition();

  // Instantly calculate the balances client-side for zero latency
  const summary = calculateGroupBalances(ledgerExpenses, ledgerSettlements, mode);

  const handleToggle = () => {
    if (!isOwner || isPending) return;

    const nextMode = mode === 'normal' ? 'reduced' : 'normal';

    // Rows re-animate on their own (keyed by mode)
    setMode(nextMode);

    // Persist to Supabase quietly (optimistic UI pattern)
    startTransition(async () => {
      try {
        await toggleGroupCalculationModeAction(groupId, mode);
        toast.success(
          nextMode === 'reduced'
            ? tx(locale, 'Debt simplification enabled globally.', 'Simplificación de deudas activada globalmente.')
            : tx(locale, 'Standard calculation enabled globally.', 'Cálculo estándar activado globalmente.')
        );
      } catch (err: unknown) {
        // Revert on error
        setMode(mode);
        const errMsg = err instanceof Error ? err.message : String(err);
        toast.error(
          tx(locale, `Error updating calculation mode: ${errMsg}`, `Error al actualizar el modo: ${errMsg}`)
        );
      }
    });
  };

  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [remindedIds, setRemindedIds] = useState<string[]>([]);
  const [, startReminder] = useTransition();

  const handleRemind = (debtorId: string) => {
    if (remindingId) return;
    setRemindingId(debtorId);
    startReminder(async () => {
      try {
        const result = await sendBalanceReminderAction(groupId, debtorId);
        if (result.success) {
          setRemindedIds((ids) => [...ids, debtorId]);
          toast.success(result.message);
        } else {
          toast.error(result.message);
        }
      } catch {
        toast.error(tx(locale, 'Could not send the reminder.', 'No se pudo enviar el recordatorio.'));
      } finally {
        setRemindingId(null);
      }
    });
  };

  const netEntries = Object.entries(summary.netBalances).sort((a, b) => b[1] - a[1]);
  const maxAbsBalance = Math.max(0, ...netEntries.map(([, balance]) => Math.abs(balance)));

  return (
    <Card>
      <CardHeader
        icon={RiScales3Line}
        title={tx(locale, 'Balance summary', 'Resumen de balances')}
        description={tx(
          locale,
          'Calculated from all group expenses and settlements.',
          'Calculado a partir de todos los gastos y pagos del grupo.'
        )}
        actions={
          isOwner ? (
            <Switch
              size="sm"
              isSelected={mode === 'reduced'}
              isDisabled={isPending}
              onChange={handleToggle}
              aria-label={tx(locale, 'Toggle debt simplification', 'Activar simplificación de deudas')}
            >
              {tx(locale, 'Simplify debts', 'Simplificar deudas')}
            </Switch>
          ) : (
            <Chip variant="caption" color={mode === 'reduced' ? 'lime' : 'neutral'} className="gap-1.5">
              <span
                aria-hidden
                className={cx('size-1.5 rounded-full bg-current', mode === 'reduced' && 'animate-pulse')}
              />
              {mode === 'reduced'
                ? tx(locale, 'Simplified mode (Admin)', 'Simplificación activa (Admin)')
                : tx(locale, 'Standard mode', 'Modo estándar')}
            </Chip>
          )
        }
      />

      {unresolvedItemizedCount > 0 ? (
        <Alert tone="warning" className="mt-4">{unresolvedItemizedMessage}</Alert>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Who owes whom: rows glide into place when the calculation mode flips */}
        <div className="min-w-0">
          <p className="mb-2 text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
            {tx(locale, 'Who owes whom', 'Quién le debe a quién')}
          </p>
          {summary.statements.length === 0 ? (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2.5 rounded-2xl bg-background-secondary-default px-4 py-3"
            >
              <RiCheckDoubleLine className="size-5 text-status-lime-text" aria-hidden />
              <p className="text-body-medium text-text-primary">
                {tx(locale, 'All settled up in this group.', 'Todo está saldado en este grupo.')}
              </p>
            </motion.div>
          ) : (
            <ul className="flex flex-col gap-2">
              <AnimatePresence initial={!reduceMotion} mode="popLayout">
                {summary.statements.map((statement, index) => (
                  <motion.li
                    key={`${mode}-${statement.fromUserId}-${statement.toUserId}`}
                    layout={!reduceMotion}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: reduceMotion ? 0 : index * 0.04, duration: 0.3 } }}
                    exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-background-secondary-default px-3 py-2.5 sm:px-4 sm:py-3"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex shrink-0 items-center" aria-hidden>
                        <MemberAvatar
                          size="sm"
                          name={memberMap[statement.fromUserId] || '?'}
                          colorIndex={memberColors[statement.fromUserId] ?? 0}
                          className="ring-2 ring-background-secondary-default"
                        />
                        <MemberAvatar
                          size="sm"
                          name={memberMap[statement.toUserId] || '?'}
                          colorIndex={memberColors[statement.toUserId] ?? 0}
                          className="-ms-1 ring-2 ring-background-secondary-default"
                        />
                      </span>
                      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-body-regular text-text-secondary">
                        <span className="truncate text-body-semibold text-text-primary">
                          {memberMap[statement.fromUserId] || tx(locale, 'Unknown', 'Desconocido')}
                        </span>
                        <RiArrowRightLine className="size-4 shrink-0 text-foreground-icon-tertiary rtl:-scale-x-100" aria-label={locale === 'es' ? 'debe a' : 'owes'} />
                        <span className="truncate text-body-semibold text-text-primary">
                          {memberMap[statement.toUserId] || tx(locale, 'Unknown', 'Desconocido')}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                      <AnimatedNumber
                        value={statement.amountCents}
                        format={(cents) => formatCurrency(Math.round(cents), defaultCurrency)}
                        className="text-body-bold tabular-nums text-text-primary"
                      />
                      {statement.toUserId === currentUserId && remindableUserIds.includes(statement.fromUserId) ? (
                        <Button
                          variant="secondary"
                          size="xs"
                          leadingIcon={RiNotification3Line}
                          disabled={remindingId !== null || remindedIds.includes(statement.fromUserId)}
                          onClick={() => handleRemind(statement.fromUserId)}
                          aria-label={tx(
                            locale,
                            `Email ${memberMap[statement.fromUserId] ?? ''} a reminder`,
                            `Mandar recordatorio por correo a ${memberMap[statement.fromUserId] ?? ''}`,
                          )}
                        >
                          {remindedIds.includes(statement.fromUserId)
                            ? tx(locale, 'Reminded', 'Recordado')
                            : remindingId === statement.fromUserId
                              ? tx(locale, 'Sending…', 'Enviando…')
                              : tx(locale, 'Remind', 'Recordar')}
                        </Button>
                      ) : null}
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>

        {/* Net balances per member */}
        <div className="min-w-0">
          <p className="mb-2 text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
            {tx(locale, 'Net balances', 'Balances netos')}
          </p>
          <ul className="flex flex-col divide-y divide-separator-border rounded-2xl border border-border-button-default">
            {netEntries.map(([userId, balance], index) => {
              const positive = balance >= 0;
              const share = maxAbsBalance > 0 ? Math.abs(balance) / maxAbsBalance : 0;
              return (
                <motion.li
                  key={userId}
                  initial={reduceMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0, transition: { delay: reduceMotion ? 0 : index * 0.04 } }}
                  className="flex items-center gap-2.5 px-3 py-2.5 sm:px-4"
                >
                  <MemberAvatar size="sm" name={memberMap[userId] || '?'} colorIndex={memberColors[userId] ?? 0} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-body-medium text-text-primary">
                      {memberMap[userId] || tx(locale, 'Unknown', 'Desconocido')}
                    </span>
                    {/* How big this balance is next to the group's largest one */}
                    <span aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-background-tertiary-default dark:bg-background-secondary-default">
                      <motion.span
                        className={cx('block h-full rounded-full', positive ? 'bg-status-lime-text' : 'bg-status-rose-text')}
                        initial={reduceMotion ? false : { width: 0 }}
                        animate={{ width: `${Math.max(share * 100, balance === 0 ? 0 : 4)}%` }}
                        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: reduceMotion ? 0 : 0.1 + index * 0.04 }}
                      />
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="hidden text-caption-1-medium text-text-tertiary sm:inline">
                      {positive ? tx(locale, 'Gets back', 'Recibe') : tx(locale, 'Owes', 'Debe')}
                    </span>
                    <Chip variant="bold" color={positive ? 'lime' : 'rose'} className="tabular-nums">
                      <span className="sm:hidden">{positive ? '+' : '−'}</span>
                      <AnimatedNumber
                        value={Math.abs(balance)}
                        format={(cents) => formatCurrency(Math.round(cents), defaultCurrency)}
                      />
                    </Chip>
                  </span>
                </motion.li>
              );
            })}
          </ul>
        </div>
      </div>
    </Card>
  );
}
