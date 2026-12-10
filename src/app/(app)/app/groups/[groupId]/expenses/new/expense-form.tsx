'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { useActionToast } from '@/components/action-toast';
import { FormSubmit } from '@/components/form-submit';
import { PageHeader } from '@/components/page-header';
import { buttonStyles } from '@/components/base/buttons/button';
import { controlClassName } from '@/components/ui/form-controls';
import { Alert } from '@/components/ui/surface';
import { Collapsible } from '@/components/ui/collapsible';
import { cx } from '@/utils/cx';
import { RiCheckLine } from '@remixicon/react';
import { ReceiptOcrUploader } from '@/components/receipt-ocr-uploader';
import { DEFAULT_EXPENSE_EVENT_COLOR } from '@/lib/expense-events';
import { tx, type Locale } from '@/lib/i18n/shared';
import { emptyItemizedFormItem } from '@/lib/itemized-expenses';
import {
  resolveReceiptSubtotal,
  resolveReceiptTipPercentage,
  toMoneyInputString,
  toPercentString,
  type ReceiptOcrResult,
} from '@/lib/receipt-ocr';
import type { ExpenseEvent, GroupMember, SplitType } from '@/lib/types';
import { formatMemberLabel } from '@/lib/utils';
import {
  createExpenseAction,
  type CreateExpenseActionState,
  type CreateExpenseFormState,
} from './actions';
import { MemberDot } from '@/components/member-avatar';

const initialState: CreateExpenseActionState = {
  success: false,
  message: '',
  timestamp: 0,
  values: {
    title: '',
    description: '',
    amount: '',
    tipPercentage: '',
    deliveryFee: '',
    currency: '',
    eventId: '',
    newEventName: '',
    newEventColor: DEFAULT_EXPENSE_EVENT_COLOR,
    expenseDate: '',
    paidBy: '',
    splitType: 'equal',
    isItemized: false,
    itemizedEqualSplit: false,
    itemizedEqualParticipantIds: [],
    items: [emptyItemizedFormItem()],
    participants: {},
  },
};

function MemberRow({
  member,
  splitType,
  values,
  locale,
}: {
  member: GroupMember;
  splitType: SplitType;
  values: CreateExpenseFormState;
  locale: Locale;
}) {
  const participantState = values.participants[member.user_id];
  const showAmount = splitType === 'custom';
  const showPercentage = splitType === 'percentage';

  return (
    <div className={cx('grid items-center gap-2 rounded-xl border border-border-button-default bg-background-primary-default p-3', showAmount || showPercentage ? 'sm:grid-cols-3' : 'sm:grid-cols-1')}>
      <label className={cx('flex cursor-pointer items-center gap-2 text-body-medium text-text-primary', (showAmount || showPercentage) && 'sm:col-span-2')}>
        <input
                  className="ui-check"
          type="checkbox"
          name={`participant_${member.user_id}_included`}
          defaultChecked={participantState?.included ?? true}
        />
        <MemberDot colorIndex={member.color_index} />
        {formatMemberLabel(member.profiles, locale)}
      </label>
      {showAmount ? (
        <input
          name={`participant_${member.user_id}_amount`}
          defaultValue={participantState?.amount ?? ''}
          type="number"
          min="0"
          step="0.01"
          placeholder={tx(locale, 'Custom amount', 'Monto personalizado')}
          className={cx(controlClassName, 'h-8')}
        />
      ) : null}
      {showPercentage ? (
        <input
          name={`participant_${member.user_id}_percentage`}
          defaultValue={participantState?.percentage ?? ''}
          type="number"
          min="0"
          step="0.001"
          placeholder={tx(locale, 'Percentage', 'Porcentaje')}
          className={cx(controlClassName, 'h-8')}
        />
      ) : null}
    </div>
  );
}

function setFormFieldValue(form: HTMLFormElement, name: string, value: string) {
  const field = form.elements.namedItem(name);
  if (!field) {
    return;
  }

  if (
    field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement ||
    field instanceof HTMLSelectElement
  ) {
    field.value = value;
  }
}

function setFormCheckboxValue(form: HTMLFormElement, name: string, checked: boolean) {
  const field = form.elements.namedItem(name);
  if (!(field instanceof HTMLInputElement)) {
    return;
  }

  field.checked = checked;
}

export function NewExpenseForm({
  groupId,
  members,
  defaultCurrency,
  availableEvents,
  locale,
}: {
  groupId: string;
  members: GroupMember[];
  defaultCurrency: 'USD' | 'MXN';
  availableEvents: ExpenseEvent[];
  locale: Locale;
}) {
  const [state, action] = useActionState(createExpenseAction, initialState);
  useActionToast(state);
  const formRef = useRef<HTMLFormElement>(null);
  const [splitType, setSplitType] = useState<SplitType>(state.values.splitType);
  const [isItemized, setIsItemized] = useState(state.values.isItemized);
  const [itemizedEqualSplit, setItemizedEqualSplit] = useState(state.values.itemizedEqualSplit);
  const [itemizedEqualParticipantIds, setItemizedEqualParticipantIds] = useState<string[]>(
    state.values.itemizedEqualParticipantIds.length > 0
      ? state.values.itemizedEqualParticipantIds
      : members.map((member) => member.user_id),
  );
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [itemRowCount, setItemRowCount] = useState(Math.max(state.values.items.length, 1));
  const pendingReceiptRef = useRef<ReceiptOcrResult | null>(null);
  const [prefillCycle, setPrefillCycle] = useState(0);
  const showCreateEvent = isCreatingEvent || state.values.newEventName.trim().length > 0;

  const today = useMemo(
    () => state.values.expenseDate || new Date().toISOString().slice(0, 10),
    [state.values.expenseDate],
  );

  useEffect(() => {
    const pendingReceipt = pendingReceiptRef.current;
    if (!pendingReceipt || !isItemized) {
      return;
    }

    const expectedRows = Math.max(pendingReceipt.items.length, 1);
    if (itemRowCount < expectedRows) {
      return;
    }

    const form = formRef.current;
    if (!form) {
      return;
    }

    setFormFieldValue(form, 'title', pendingReceipt.title);

    const subtotal = resolveReceiptSubtotal(pendingReceipt);
    setFormFieldValue(form, 'amount', toMoneyInputString(subtotal));
    setFormFieldValue(form, 'deliveryFee', toMoneyInputString(pendingReceipt.deliveryFee));
    setFormFieldValue(form, 'tipPercentage', toPercentString(resolveReceiptTipPercentage(pendingReceipt)));

    if (pendingReceipt.currency) {
      setFormFieldValue(form, 'currency', pendingReceipt.currency);
    }
    if (pendingReceipt.expenseDate) {
      setFormFieldValue(form, 'expenseDate', pendingReceipt.expenseDate);
    }

    for (let index = 0; index < itemRowCount; index += 1) {
      const item = pendingReceipt.items[index];
      setFormFieldValue(form, `item_${index}_name`, item?.name ?? '');
      setFormFieldValue(form, `item_${index}_unitPrice`, toMoneyInputString(item?.unitPrice ?? null));
      setFormFieldValue(form, `item_${index}_quantity`, item ? String(item.quantity) : '1');
      setFormFieldValue(form, `item_${index}_notes`, '');
      setFormCheckboxValue(form, `item_${index}_shared`, false);

      const assigneeCheckboxes = form.querySelectorAll<HTMLInputElement>(
        `input[name^="item_${index}_assignee_"]`,
      );
      assigneeCheckboxes.forEach((checkbox) => {
        checkbox.checked = false;
      });
    }

    pendingReceiptRef.current = null;
  }, [prefillCycle, isItemized, itemRowCount]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        backHref={`/app/groups/${groupId}`}
        backLabel={tx(locale, 'Back to group', 'Volver al grupo')}
        title={tx(locale, 'Create expense', 'Crear gasto')}
      />

      <form
        ref={formRef}
        action={action}
        className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6"
      >
        <input type="hidden" name="groupId" value={groupId} />
        <input type="hidden" name="locale" value={locale} />

        <label className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-primary">{tx(locale, 'Title', 'Título')}</span>
          <input
            name="title"
            defaultValue={state.values.title}
            required
            placeholder={tx(locale, 'Dinner', 'Cena')}
            className={cx(controlClassName, 'h-9')}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-primary">{tx(locale, 'Description (optional)', 'Descripción (opcional)')}</span>
          <input
            name="description"
            defaultValue={state.values.description}
            placeholder={tx(locale, 'Friday dinner downtown', 'Cena del viernes en el centro')}
            className={cx(controlClassName, 'h-9')}
          />
        </label>

        <ReceiptOcrUploader
          locale={locale}
          onParsed={(receipt) => {
            setIsItemized(true);
            setItemRowCount(Math.max(receipt.items.length, 1));
            pendingReceiptRef.current = receipt;
            setPrefillCycle((cycle) => cycle + 1);
          }}
        />

        <section className="flex flex-col gap-3 rounded-2xl border border-border-button-default p-4">
          <div className="flex items-center justify-between">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Event (optional)', 'Evento (opcional)')}</span>
            <button
              type="button"
              onClick={() => setIsCreatingEvent((value) => !value)}
              className={cx(buttonStyles.base, buttonStyles.size.xs, buttonStyles.variant.secondary)}
              aria-label={tx(locale, 'Create new event', 'Crear nuevo evento')}
              title={tx(locale, 'Create new event', 'Crear nuevo evento')}
            >
              +
            </button>
          </div>

          <select
            name="eventId"
            defaultValue={state.values.eventId}
            className={cx(controlClassName, 'h-9 ui-select')}
          >
            <option value="">{tx(locale, 'No event', 'Sin evento')}</option>
            {availableEvents.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </select>

          <Collapsible open={showCreateEvent} className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input
              name="newEventName"
              defaultValue={state.values.newEventName}
              placeholder={tx(locale, 'New event name', 'Nombre del nuevo evento')}
              className={cx(controlClassName, 'h-9')}
            />
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-2lg bg-background-tertiary-default px-2.5 text-body-2-medium text-text-secondary">
              {tx(locale, 'Color', 'Color')}
              <input
                type="color"
                name="newEventColor"
                defaultValue={state.values.newEventColor || DEFAULT_EXPENSE_EVENT_COLOR}
                className="ui-color"
              />
            </label>
          </Collapsible>

          <p className="text-caption-1-medium text-text-secondary">
            {tx(
              locale,
              'Select an existing event or click + to create one without leaving this form.',
              'Selecciona un evento existente o da clic en + para crear uno sin salir del formulario.',
            )}
          </p>
        </section>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 text-body-medium text-text-primary shadow-xs transition-colors hover:border-border-button-hover has-checked:border-accent-500 has-checked:bg-background-secondary-default">
          <input
                  className="ui-check"
            name="isItemized"
            type="checkbox"
            checked={isItemized}
            onChange={(event) => setIsItemized(event.target.checked)}
          />
          {tx(locale, 'Enable Itemized Expense', 'Activar gasto itemizado')}
        </label>

        <Collapsible open={isItemized}>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 text-body-medium text-text-primary shadow-xs transition-colors hover:border-border-button-hover has-checked:border-accent-500 has-checked:bg-background-secondary-default">
            <input
                  className="ui-check"
              name="itemizedEqualSplit"
              type="checkbox"
              checked={itemizedEqualSplit}
              onChange={(event) => {
                const checked = event.target.checked;
                setItemizedEqualSplit(checked);
                if (checked && itemizedEqualParticipantIds.length === 0) {
                  setItemizedEqualParticipantIds(members.map((member) => member.user_id));
                }
              }}
            />
            {tx(
              locale,
              'Split itemized expense equally across all current group members',
              'Dividir gasto itemizado en partes iguales entre todos los miembros actuales del grupo',
            )}
          </label>
        </Collapsible>

        <Collapsible open={isItemized && itemizedEqualSplit}>
          <section className="flex flex-col gap-3 rounded-2xl border border-border-button-default p-4">
            <p className="text-body-medium text-text-primary">
              {tx(locale, 'Participants for equal split', 'Participantes para división igual')}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {members.map((member) => {
                const label = formatMemberLabel(member.profiles, locale);
                const checked = itemizedEqualParticipantIds.includes(member.user_id);
                return (
                  <label key={`equal-split-${member.user_id}`} className="inline-flex cursor-pointer items-center gap-2 text-body-medium text-text-primary">
                    <input
                  className="ui-check"
                      type="checkbox"
                      name={`itemizedEqualParticipant_${member.user_id}`}
                      checked={checked}
                      onChange={(event) => {
                        const enabled = event.target.checked;
                        setItemizedEqualParticipantIds((current) => {
                          if (enabled) {
                            return [...new Set([...current, member.user_id])];
                          }
                          return current.filter((id) => id !== member.user_id);
                        });
                      }}
                    />
                    {label}
                  </label>
                );
              })}
            </div>
          </section>
        </Collapsible>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Subtotal amount', 'Monto subtotal')}</span>
            <input
              required={!isItemized}
              name="amount"
              defaultValue={state.values.amount}
              type="number"
              min="0.01"
              step="0.01"
              disabled={isItemized}
              className={cx(controlClassName, 'h-9')}
            />
            {isItemized ? (
              <p className="text-caption-1-medium text-text-secondary">
                {tx(
                  locale,
                  'For itemized expenses, subtotal is calculated from line items.',
                  'Para gastos itemizados, el subtotal se calcula con los artículos.',
                )}
              </p>
            ) : null}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Tip % (optional)', 'Propina % (opcional)')}</span>
            <input
              name="tipPercentage"
              defaultValue={state.values.tipPercentage}
              type="number"
              min="0"
              step="0.001"
              className={cx(controlClassName, 'h-9')}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Delivery fee (optional)', 'Cargo de envío (opcional)')}</span>
            <input
              name="deliveryFee"
              defaultValue={state.values.deliveryFee}
              type="number"
              min="0"
              step="0.01"
              className={cx(controlClassName, 'h-9')}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Currency', 'Moneda')}</span>
            <input
              required
              name="currency"
              defaultValue={state.values.currency || defaultCurrency}
              maxLength={3}
              className={cx(controlClassName, 'h-9 uppercase')}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Date', 'Fecha')}</span>
            <input
              required
              name="expenseDate"
              type="date"
              defaultValue={today}
              lang="es-MX"
              title="DD/MM/YYYY"
              className={cx(controlClassName, 'h-9')}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-primary">{tx(locale, 'Paid by', 'Pagado por')}</span>
          <select
            name="paidBy"
            required
            defaultValue={state.values.paidBy}
            className={cx(controlClassName, 'h-9 ui-select')}
          >
            {members.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {formatMemberLabel(member.profiles, locale)}
              </option>
            ))}
          </select>
        </label>

        <Collapsible open={isItemized}>
          <section className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default p-4">
            <div className="flex items-center justify-between">
              <p className="text-body-medium text-text-primary">Receipt line items</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setItemRowCount((count) => count + 1)}
                  className={cx(buttonStyles.base, buttonStyles.size.xs, buttonStyles.variant.secondary)}
                >
                  Add item
                </button>
                {itemRowCount > 1 ? (
                  <button
                    type="button"
                    onClick={() => setItemRowCount((count) => Math.max(1, count - 1))}
                    className={cx(buttonStyles.base, buttonStyles.size.xs, buttonStyles.variant.secondary)}
                  >
                    Remove last
                  </button>
                ) : null}
              </div>
            </div>

            <div className="space-y-3">
              {Array.from({ length: itemRowCount }, (_, index) => {
                const item = state.values.items[index] ?? emptyItemizedFormItem();
                const itemKey = `item-${index}-${item.name}-${item.unitPrice}-${item.quantity}-${item.isShared}-${item.notes}-${item.assigneeUserIds.join(',')}`;

                return (
                  <div key={itemKey} className="flex flex-col gap-3 rounded-2xl border border-border-button-default p-4">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        name={`item_${index}_name`}
                        defaultValue={item.name}
                        placeholder="Item name"
                        className={cx(controlClassName, 'h-9')}
                      />
                      <input
                        name={`item_${index}_unitPrice`}
                        defaultValue={item.unitPrice}
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Unit price"
                        className={cx(controlClassName, 'h-9')}
                      />
                      <input
                        name={`item_${index}_quantity`}
                        defaultValue={item.quantity}
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Quantity"
                        className={cx(controlClassName, 'h-9')}
                      />
                    </div>

                    <div className="grid gap-2 sm:grid-cols-[auto_1fr] sm:items-center">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-body-medium text-text-primary">
                        <input
                  className="ui-check"
                          name={`item_${index}_shared`}
                          type="checkbox"
                          defaultChecked={itemizedEqualSplit ? true : item.isShared}
                          disabled={itemizedEqualSplit}
                        />
                        Shared item
                      </label>
                      <input
                        name={`item_${index}_notes`}
                        defaultValue={item.notes}
                        placeholder="Notes (optional)"
                        className={cx(controlClassName, 'h-9')}
                      />
                    </div>

                    {itemizedEqualSplit ? (
                      <p className="text-caption-1-medium text-text-secondary">
                        {tx(
                          locale,
                          'Equal itemized mode is enabled: this item will be shared by every current group member.',
                          'El modo itemizado igual está activado: este artículo se compartirá entre todos los miembros actuales del grupo.',
                        )}
                      </p>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-caption-1-semibold text-text-secondary">Pre-assign users (optional)</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {members.map((member) => {
                            const label = formatMemberLabel(member.profiles, locale);
                            const checked = item.assigneeUserIds.includes(member.user_id);
                            return (
                              <label key={`${index}-${member.user_id}`} className="inline-flex cursor-pointer items-center gap-2 text-body-2-medium text-text-primary">
                                <input
                  className="ui-check"
                                  type="checkbox"
                                  name={`item_${index}_assignee_${member.user_id}`}
                                  defaultChecked={checked}
                                />
                                {label}
                              </label>
                            );
                          })}
                        </div>
                        <p className="text-caption-1-medium text-text-secondary">
                          Non-shared items allow one assignee. Shared items split equally across selected assignees.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </Collapsible>

        <Collapsible open={!isItemized} className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Split type', 'Tipo de división')}</span>
            <select
              name="splitType"
              value={splitType}
              onChange={(event) => setSplitType(event.target.value as SplitType)}
              className={cx(controlClassName, 'h-9 ui-select')}
            >
              <option value="equal">{tx(locale, 'Equal', 'Igual')}</option>
              <option value="custom">{tx(locale, 'Custom amounts', 'Montos personalizados')}</option>
              <option value="percentage">{tx(locale, 'Percentages', 'Porcentajes')}</option>
            </select>
          </label>

          <div className="space-y-2">
            <p className="text-body-medium text-text-primary">{tx(locale, 'Participants', 'Participantes')}</p>
            {members.map((member) => (
              <MemberRow
                key={member.user_id}
                member={member}
                splitType={splitType}
                values={state.values}
                locale={locale}
              />
            ))}
            <p className="text-caption-1-medium text-text-secondary">
              {tx(
                locale,
                'For equal split, just choose participants. For custom/percentage, provide values for selected participants.',
                'Para división igual, solo elige participantes. Para montos personalizados o porcentajes, captura valores para los participantes seleccionados.',
              )}
            </p>
          </div>
        </Collapsible>

        {!state.success && state.message ? (
          <Alert tone="error">{state.message}</Alert>
        ) : null}

        <div className="flex justify-end">
          <FormSubmit leadingIcon={RiCheckLine} pendingText={tx(locale, 'Saving expense...', 'Guardando gasto...')}>
            {tx(locale, 'Save expense', 'Guardar gasto')}
          </FormSubmit>
        </div>
      </form>
    </div>
  );
}
