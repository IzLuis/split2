'use client';

import { useActionState, useMemo } from 'react';
import { useActionToast } from '@/components/action-toast';
import { FormSubmit } from '@/components/form-submit';
import { PageHeader } from '@/components/page-header';
import {
  RiArrowRightLine,
  RiCheckDoubleLine,
  RiCheckLine,
  RiExchangeDollarLine,
  RiWallet3Line,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Field, SelectInput, TextInput } from '@/components/ui/form-controls';
import { Alert, Card, CardHeader } from '@/components/ui/surface';
import { tx, type Locale } from '@/lib/i18n/shared';
import type { GroupMember } from '@/lib/types';
import { formatCurrency, formatMemberLabel } from '@/lib/utils';
import { createSettlementAction, type CreateSettlementFormState } from './actions';

const initialState: CreateSettlementFormState = {
  success: false,
  message: '',
  timestamp: 0,
  values: {
    amount: '',
    currency: 'MXN',
    settledOn: '',
    payerId: '',
    receiverId: '',
    note: '',
  },
};

export function NewSettlementForm({
  groupId,
  members,
  locale,
  currentUserId,
  defaultCurrency,
  suggestedReceiverId,
  suggestedAmountCents,
  debtReminders,
}: {
  groupId: string;
  members: GroupMember[];
  locale: Locale;
  currentUserId: string;
  defaultCurrency: 'USD' | 'MXN';
  suggestedReceiverId: string;
  suggestedAmountCents: number | null;
  debtReminders: Array<{
    receiverUserId: string;
    amountCents: number;
  }>;
}) {
  const [state, action] = useActionState(createSettlementAction, initialState);
  useActionToast(state);
  const today = useMemo(
    () => state.values.settledOn || new Date().toISOString().slice(0, 10),
    [state.values.settledOn],
  );
  const defaultPayerId = state.values.payerId || currentUserId;
  const defaultReceiverId = state.values.receiverId || suggestedReceiverId;
  const defaultAmountValue = state.values.amount || (
    suggestedAmountCents && suggestedAmountCents > 0
      ? (suggestedAmountCents / 100).toFixed(2)
      : ''
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        backHref={`/app/groups/${groupId}`}
        backLabel={tx(locale, 'Back to group', 'Volver al grupo')}
        title={tx(locale, 'Record settlement', 'Registrar pago')}
      />

      <form action={action} className="flex flex-col gap-6">
        <input type="hidden" name="groupId" value={groupId} />
        <input type="hidden" name="locale" value={locale} />

        <Card className="flex flex-col gap-3">
          <CardHeader icon={RiWallet3Line} title={tx(locale, 'Your current debts', 'Tus deudas actuales')} />
          {debtReminders.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-2xl bg-background-secondary-default px-4 py-3">
              <RiCheckDoubleLine className="size-5 text-status-lime-text" aria-hidden />
              <p className="text-body-regular text-text-secondary">
                {tx(
                  locale,
                  'You do not currently owe anyone in this group.',
                  'Actualmente no le debes a nadie en este grupo.',
                )}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {debtReminders.map((debt) => {
                const receiver = members.find((member) => member.user_id === debt.receiverUserId);
                return (
                  <li
                    key={debt.receiverUserId}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-background-secondary-default px-4 py-3"
                  >
                    <span className="text-body-regular text-text-secondary">
                      {tx(locale, 'You owe', 'Debes a')}{' '}
                      <span className="text-body-semibold text-text-primary">{formatMemberLabel(receiver?.profiles ?? null, locale)}</span>
                    </span>
                    <Chip color="rose" className="tabular-nums">{formatCurrency(debt.amountCents, defaultCurrency)}</Chip>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <CardHeader icon={RiExchangeDollarLine} title={tx(locale, 'Payment', 'Pago')} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={tx(locale, 'Amount', 'Monto')}>
              <TextInput required name="amount" defaultValue={defaultAmountValue} type="number" min="0.01" step="0.01" inputMode="decimal" />
            </Field>

            <Field label={tx(locale, 'Currency', 'Moneda')}>
              <SelectInput name="currency" defaultValue={state.values.currency || defaultCurrency}>
                <option value="MXN">MXN</option>
                <option value="USD">USD</option>
              </SelectInput>
            </Field>

            <Field label={tx(locale, 'Date', 'Fecha')}>
              <TextInput required name="settledOn" type="date" defaultValue={today} lang="es-MX" title="DD/MM/YYYY" />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <Field label={tx(locale, 'Who paid', 'Quién pagó')}>
              <SelectInput required name="payerId" defaultValue={defaultPayerId}>
                {members.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {formatMemberLabel(member.profiles, locale)}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <RiArrowRightLine aria-hidden className="mb-2 hidden size-5 text-foreground-icon-tertiary sm:block rtl:-scale-x-100" />

            <Field label={tx(locale, 'Who received', 'Quién recibió')}>
              <SelectInput required name="receiverId" defaultValue={defaultReceiverId}>
                {members.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {formatMemberLabel(member.profiles, locale)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </div>

          <Field label={tx(locale, 'Note (optional)', 'Nota (opcional)')}>
            <TextInput name="note" defaultValue={state.values.note} placeholder={tx(locale, 'Cash transfer', 'Transferencia')} />
          </Field>
        </Card>

        {!state.success && state.message ? <Alert tone="error">{state.message}</Alert> : null}

        <div className="flex justify-end">
          <FormSubmit leadingIcon={RiCheckLine} pendingText={tx(locale, 'Saving settlement...', 'Guardando pago...')}>
            {tx(locale, 'Save settlement', 'Guardar pago')}
          </FormSubmit>
        </div>
      </form>
    </div>
  );
}
