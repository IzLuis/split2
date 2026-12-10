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

type GroupBalanceSummaryProps = {
  groupId: string;
  initialCalculationMode: 'normal' | 'reduced';
  isOwner: boolean;
  locale: 'en' | 'es';
  ledgerExpenses: LedgerExpense[];
  ledgerSettlements: LedgerSettlement[];
  memberMap: Record<string, string>;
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
  defaultCurrency,
  unresolvedItemizedCount,
  unresolvedItemizedMessage,
  currentUserId,
  remindableUserIds,
}: GroupBalanceSummaryProps) {
  const [mode, setMode] = useState<'normal' | 'reduced'>(initialCalculationMode);
  const [isPending, startTransition] = useTransition();
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Instantly calculate the balances client-side for zero latency
  const summary = calculateGroupBalances(ledgerExpenses, ledgerSettlements, mode);

  const handleToggle = () => {
    if (!isOwner || isPending) return;

    const nextMode = mode === 'normal' ? 'reduced' : 'normal';

    // Trigger local transition animation
    setIsTransitioning(true);
    setMode(nextMode);

    setTimeout(() => {
      setIsTransitioning(false);
    }, 250);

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

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Who owes whom, with a soft morph when the calculation mode flips */}
        <div>
          <p className="mb-2 text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
            {tx(locale, 'Who owes whom', 'Quién le debe a quién')}
          </p>
          {summary.statements.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-background-secondary-default px-4 py-3">
              <RiCheckDoubleLine className="size-5 text-status-lime-text" aria-hidden />
              <p className="text-body-medium text-text-primary">
                {tx(locale, 'All settled up in this group.', 'Todo está saldado en este grupo.')}
              </p>
            </div>
          ) : (
            <ul
              className={cx(
                'flex flex-col gap-2 transition-all duration-300',
                isTransitioning
                  ? 'translate-y-1 scale-[0.985] opacity-40 blur-[0.5px]'
                  : 'translate-y-0 scale-100 opacity-100 blur-0',
              )}
            >
              {summary.statements.map((statement) => (
                <li
                  key={`${statement.fromUserId}-${statement.toUserId}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-background-secondary-default px-4 py-3"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-body-regular text-text-secondary">
                    <span className="text-body-semibold text-text-primary">
                      {memberMap[statement.fromUserId] || tx(locale, 'Unknown', 'Desconocido')}
                    </span>
                    <RiArrowRightLine className="size-4 text-foreground-icon-tertiary rtl:-scale-x-100" aria-label={locale === 'es' ? 'debe a' : 'owes'} />
                    <span className="text-body-semibold text-text-primary">
                      {memberMap[statement.toUserId] || tx(locale, 'Unknown', 'Desconocido')}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-body-bold tabular-nums text-text-primary">
                      {formatCurrency(statement.amountCents, defaultCurrency)}
                    </span>
                    {statement.toUserId === currentUserId && remindableUserIds.includes(statement.fromUserId) ? (
                      <Button
                        variant="secondary"
                        size="xs"
                        leadingIcon={RiNotification3Line}
                        isDisabled={remindingId !== null || remindedIds.includes(statement.fromUserId)}
                        onPress={() => handleRemind(statement.fromUserId)}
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
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Net balances per member */}
        <div>
          <p className="mb-2 text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
            {tx(locale, 'Net balances', 'Balances netos')}
          </p>
          <ul
            className={cx(
              'flex flex-col divide-y divide-separator-border rounded-2xl border border-border-button-default transition-all duration-300',
              isTransitioning ? 'scale-[0.99] opacity-70' : 'scale-100 opacity-100',
            )}
          >
            {netEntries.map(([userId, balance]) => {
              const positive = balance >= 0;
              return (
                <li key={userId} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="truncate text-body-medium text-text-primary">
                    {memberMap[userId] || tx(locale, 'Unknown', 'Desconocido')}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="text-caption-1-medium text-text-tertiary">
                      {positive ? tx(locale, 'Gets back', 'Recibe') : tx(locale, 'Owes', 'Debe')}
                    </span>
                    <Chip variant="bold" color={positive ? 'lime' : 'rose'} className="tabular-nums">
                      {formatCurrency(Math.abs(balance), defaultCurrency)}
                    </Chip>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Card>
  );
}
