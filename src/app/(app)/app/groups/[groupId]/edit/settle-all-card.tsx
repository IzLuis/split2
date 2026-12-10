'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { RiArrowRightLine, RiCheckDoubleLine, RiCloseLine, RiMailForbidLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { toast } from '@/components/base/toast/toast';
import { MemberAvatar } from '@/components/member-avatar';
import { Card, CardHeader } from '@/components/ui/surface';
import { tx, type Locale } from '@/lib/i18n/shared';
import { formatCurrency } from '@/lib/utils';
import { settleAllDebtsAction } from './settle-all-actions';

export type PendingDebt = {
  fromName: string;
  fromColor: number;
  toName: string;
  toColor: number;
  amountCents: number;
};

export function SettleAllCard({
  groupId,
  pending,
  currency,
  locale,
}: {
  groupId: string;
  pending: PendingDebt[];
  currency: string;
  locale: Locale;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const nothingToSettle = pending.length === 0;

  const settle = () => {
    startTransition(async () => {
      const result = await settleAllDebtsAction(groupId).catch(() => ({
        ok: false,
        count: 0,
        message: tx(locale, 'Could not settle the debts. Try again.', 'No se pudieron saldar las deudas. Inténtalo de nuevo.'),
      }));
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setConfirming(false);
      router.push(`/app/groups/${groupId}`);
    });
  };

  return (
    <Card className="flex flex-col gap-4">
      <CardHeader
        icon={RiCheckDoubleLine}
        title={tx(locale, 'Settle all debts', 'Saldar todas las deudas')}
        description={tx(
          locale,
          'Records every pending payment at once so everyone ends up even. Nobody gets an email, and the payments are marked in the activity list.',
          'Registra de una vez todos los pagos pendientes para que todos queden a mano. No se envía ningún correo y los pagos quedan marcados en los movimientos.',
        )}
      />

      {nothingToSettle ? (
        <p className="text-body-regular text-text-secondary">
          {tx(locale, 'Everyone is already even. 🎉', 'Todos ya están a mano. 🎉')}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {pending.map((debt, index) => (
            <motion.li
              key={`${debt.fromName}-${debt.toName}-${index}`}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className="flex min-w-0 items-center gap-2 rounded-xl bg-background-secondary-default px-3 py-2"
            >
              <MemberAvatar name={debt.fromName} colorIndex={debt.fromColor} size="sm" />
              <span className="min-w-0 truncate text-body-medium text-text-primary">{debt.fromName}</span>
              <RiArrowRightLine className="size-4 shrink-0 text-foreground-icon-tertiary rtl:-scale-x-100" aria-hidden />
              <MemberAvatar name={debt.toName} colorIndex={debt.toColor} size="sm" />
              <span className="min-w-0 truncate text-body-medium text-text-primary">{debt.toName}</span>
              <span className="ms-auto shrink-0 text-body-medium tabular-nums text-text-primary">
                {formatCurrency(debt.amountCents, currency)}
              </span>
            </motion.li>
          ))}
        </ul>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {confirming ? (
          <motion.div
            key="confirm"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.98 }}
            className="flex flex-col gap-3 rounded-2xl border border-border-button-default p-4"
          >
            <p className="text-body-medium text-text-primary">
              {tx(
                locale,
                `Record ${pending.length} payment${pending.length === 1 ? '' : 's'} and set every balance to zero?`,
                `¿Registrar ${pending.length} pago${pending.length === 1 ? '' : 's'} y dejar todos los balances en cero?`,
              )}
            </p>
            <p className="flex items-center gap-1.5 text-caption-1-medium text-text-secondary">
              <RiMailForbidLine className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
              {tx(locale, 'No emails will be sent.', 'No se enviará ningún correo.')}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" leadingIcon={RiCloseLine} onClick={() => setConfirming(false)} disabled={isPending}>
                {tx(locale, 'Cancel', 'Cancelar')}
              </Button>
              <Button type="button" leadingIcon={RiCheckDoubleLine} onClick={settle} disabled={isPending} aria-busy={isPending}>
                {isPending
                  ? tx(locale, 'Settling...', 'Saldando...')
                  : tx(locale, 'Yes, settle everything', 'Sí, saldar todo')}
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="start"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            className="flex justify-end"
          >
            <Button
              type="button"
              variant="secondary"
              leadingIcon={RiCheckDoubleLine}
              onClick={() => setConfirming(true)}
              disabled={nothingToSettle}
            >
              {tx(locale, 'Settle all debts', 'Saldar todas las deudas')}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
