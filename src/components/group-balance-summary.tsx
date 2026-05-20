'use client';

import React, { useState, useTransition } from 'react';
import { calculateGroupBalances, type LedgerExpense, type LedgerSettlement } from '@/lib/domain/balances';
import { formatCurrency } from '@/lib/utils';
import { tx } from '@/lib/i18n/shared';
import { toggleGroupCalculationModeAction } from '@/app/(app)/app/groups/[groupId]/actions';
import { toast } from 'sonner';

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

  return (
    <section className="rounded-xl border border-slate-200 bg-white/95 p-5 shadow-sm transition-all duration-300 hover:border-slate-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-medium text-slate-900">
            {tx(locale, 'Balance summary', 'Resumen de balances')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {tx(
              locale,
              'Calculated from all group expenses and settlements.',
              'Calculado a partir de todos los gastos y pagos del grupo.'
            )}
          </p>
        </div>

        {/* Dynamic calculation toggle */}
        <div className="flex items-center gap-3">
          {isOwner ? (
            <>
              <span className="text-xs font-medium text-slate-600">
                {tx(locale, 'Simplify debts', 'Simplificar deudas')}
              </span>
              <button
                type="button"
                onClick={handleToggle}
                disabled={isPending}
                aria-label="Toggle debt simplification"
                className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:opacity-50"
                style={{
                  backgroundColor: mode === 'reduced' ? '#0f172a' : '#cbd5e1',
                }}
              >
                <span
                  className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-250 ease-out"
                  style={{
                    transform: mode === 'reduced' ? 'translateX(24px)' : 'translateX(4px)',
                  }}
                />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300 transition-all duration-300">
              <span className={`h-1.5 w-1.5 rounded-full ${mode === 'reduced' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              {mode === 'reduced'
                ? tx(locale, 'Simplified mode (Admin)', 'Simplificación activa (Admin)')
                : tx(locale, 'Standard mode', 'Modo estándar')}
            </div>
          )}
        </div>
      </div>

      {unresolvedItemizedCount > 0 ? (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 transition-all duration-300">
          {unresolvedItemizedMessage}
        </p>
      ) : null}

      {/* Statements with elastic-morph micro-animation */}
      <div className="mt-4 border-t border-slate-100 pt-3">
        {summary.statements.length === 0 ? (
          <p className="text-sm text-slate-600 transition-all duration-300">
            {tx(locale, 'All settled up in this group.', 'Todo está saldado en este grupo.')}
          </p>
        ) : (
          <ul
            className={`space-y-2.5 transition-all duration-300 ${
              isTransitioning
                ? 'translate-y-1 scale-[0.985] opacity-40 blur-[0.5px]'
                : 'translate-y-0 scale-100 opacity-100 blur-0'
            }`}
          >
            {summary.statements.map((statement) => (
              <li
                key={`${statement.fromUserId}-${statement.toUserId}`}
                className="flex items-center justify-between rounded-lg bg-slate-50/50 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
              >
                <span>
                  <span className="font-semibold text-slate-900">
                    {memberMap[statement.fromUserId] || tx(locale, 'Unknown', 'Desconocido')}
                  </span>{' '}
                  {locale === 'es' ? 'debe a' : 'owes'}{' '}
                  <span className="font-semibold text-slate-900">
                    {memberMap[statement.toUserId] || tx(locale, 'Unknown', 'Desconocido')}
                  </span>
                </span>
                <span className="font-bold text-slate-950 bg-slate-100 px-2 py-0.5 rounded">
                  {formatCurrency(statement.amountCents, defaultCurrency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Net Balances breakdown */}
      <div
        className={`mt-4 grid gap-2.5 sm:grid-cols-2 transition-all duration-300 ${
          isTransitioning
            ? 'scale-[0.99] opacity-70'
            : 'scale-100 opacity-100'
        }`}
      >
        {Object.entries(summary.netBalances)
          .sort((a, b) => b[1] - a[1])
          .map(([userId, balance]) => (
            <div
              key={userId}
              className={`rounded-lg border p-3 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xs ${
                balance >= 0
                  ? 'border-emerald-100 bg-emerald-50/15'
                  : 'border-rose-100 bg-rose-50/15'
              }`}
            >
              <p className="font-semibold text-slate-900">
                {memberMap[userId] || tx(locale, 'Unknown', 'Desconocido')}
              </p>
              <p
                className={`mt-0.5 font-medium ${
                  balance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {balance >= 0 ? tx(locale, 'Gets back ', 'Recibe ') : tx(locale, 'Owes ', 'Debe ')}
                {formatCurrency(Math.abs(balance), defaultCurrency)}
              </p>
            </div>
          ))}
      </div>
    </section>
  );
}
