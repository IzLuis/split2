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
import { RiCheckLine, RiDeleteBinLine } from '@remixicon/react';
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
import {
  deleteExpenseAction,
  type DeleteExpenseActionState,
  type EditExpenseFormState,
} from './actions';
import type { ExpenseEvent, GroupMember, SplitType } from '@/lib/types';
import { formatMemberLabel } from '@/lib/utils';
import { MemberDot } from '@/components/member-avatar';

function MemberRow({
  member,
  splitType,
  values,
  locale,
}: {
  member: GroupMember;
  splitType: SplitType;
  values: EditExpenseFormState['values'];
  locale: Locale;
}) {
  const participantState = values.participants[member.user_id];

  return (
    <div className="grid items-center gap-2 rounded-xl border border-border-button-default bg-background-primary-default p-3 sm:grid-cols-4">
      <label className="flex cursor-pointer items-center gap-2 text-body-medium text-text-primary sm:col-span-2">
        <input
                  className="ui-check"
          type="checkbox"
          name={`participant_${member.user_id}_included`}
          defaultChecked={participantState?.included ?? false}
        />
        <MemberDot colorIndex={member.color_index} />
        {formatMemberLabel(member.profiles, locale)}
      </label>
      <input
        name={`participant_${member.user_id}_amount`}
        defaultValue={participantState?.amount ?? ''}
        type="number"
        min="0"
        step="0.01"
        placeholder={tx(locale, 'Custom amount', 'Monto personalizado')}
        disabled={splitType !== 'custom'}
        className={cx(controlClassName, 'h-8')}
      />
      <input
        name={`participant_${member.user_id}_percentage`}
        defaultValue={participantState?.percentage ?? ''}
        type="number"
        min="0"
        step="0.001"
        placeholder={tx(locale, '%', '%')}
        disabled={splitType !== 'percentage'}
        className={cx(controlClassName, 'h-8')}
      />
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

export function EditExpenseForm({
  groupId,
  expenseId,
  updateAction,
  initialState,
  members,
  availableEvents,
  locale,
}: {
  groupId: string;
  expenseId: string;
  updateAction: (state: EditExpenseFormState, formData: FormData) => Promise<EditExpenseFormState>;
  initialState: EditExpenseFormState;
  members: GroupMember[];
  availableEvents: ExpenseEvent[];
  locale: Locale;
}) {
  const [state, formAction] = useActionState(updateAction, initialState);
  useActionToast(state);
  const formRef = useRef<HTMLFormElement>(null);
  const [splitType, setSplitType] = useState<SplitType>(initialState.values.splitType);
  const [isItemized, setIsItemized] = useState(initialState.values.isItemized);
  const [itemizedEqualSplit, setItemizedEqualSplit] = useState(initialState.values.itemizedEqualSplit);
  const [itemizedEqualParticipantIds, setItemizedEqualParticipantIds] = useState<string[]>(
    initialState.values.itemizedEqualParticipantIds.length > 0
      ? initialState.values.itemizedEqualParticipantIds
      : members.map((member) => member.user_id),
  );
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [itemRowCount, setItemRowCount] = useState(Math.max(initialState.values.items.length, 1));
  const pendingReceiptRef = useRef<ReceiptOcrResult | null>(null);
  const [prefillCycle, setPrefillCycle] = useState(0);
  const showCreateEvent = isCreatingEvent || state.values.newEventName.trim().length > 0;
  const deleteAction = useMemo(() => deleteExpenseAction.bind(null, groupId, expenseId), [groupId, expenseId]);
  const deleteInitialState: DeleteExpenseActionState = useMemo(
    () => ({
      success: false,
      message: '',
      timestamp: 0,
      values: {},
    }),
    [],
  );
  const [deleteState, deleteFormAction] = useActionState(deleteAction, deleteInitialState);
  useActionToast(deleteState);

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
        backHref={`/app/groups/${groupId}/expenses/${expenseId}`}
        backLabel={tx(locale, 'Back to expense', 'Volver al gasto')}
        title={tx(locale, 'Edit expense', 'Editar gasto')}
      />

      <form
        ref={formRef}
        action={formAction}
        className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6"
      >
        <input type="hidden" name="locale" value={locale} />
        <label className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-primary">{tx(locale, 'Title', 'Título')}</span>
          <input name="title" required defaultValue={state.values.title} className={cx(controlClassName, 'h-9')} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-primary">{tx(locale, 'Description', 'Descripción')}</span>
          <input name="description" defaultValue={state.values.description} className={cx(controlClassName, 'h-9')} />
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
              name="amount"
              required={!isItemized}
              disabled={isItemized}
              defaultValue={state.values.amount}
              type="number"
              min="0.01"
              step="0.01"
              className={cx(controlClassName, 'h-9')}
            />
            {isItemized ? (
              <p className="text-caption-1-medium text-text-secondary">
                {tx(
                  locale,
                  'For itemized expenses, subtotal is calculated from line items.',
                  'Para gastos itemizados, el subtotal se calcula a partir de los artículos.',
                )}
              </p>
            ) : null}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Tip %', 'Propina %')}</span>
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
            <span className="text-body-medium text-text-primary">{tx(locale, 'Delivery fee', 'Cargo de envío')}</span>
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
            <input name="currency" required defaultValue={state.values.currency} maxLength={3} className={cx(controlClassName, 'h-9 uppercase')} />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-primary">{tx(locale, 'Date', 'Fecha')}</span>
            <input
              name="expenseDate"
              required
              defaultValue={state.values.expenseDate}
              type="date"
              lang="es-MX"
              title="DD/MM/YYYY"
              className={cx(controlClassName, 'h-9')}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-primary">{tx(locale, 'Paid by', 'Pagado por')}</span>
          <select name="paidBy" required defaultValue={state.values.paidBy} className={cx(controlClassName, 'h-9 ui-select')}>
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
              <p className="text-body-medium text-text-primary">{tx(locale, 'Receipt line items', 'Artículos del ticket')}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setItemRowCount((count) => count + 1)}
                  className={cx(buttonStyles.base, buttonStyles.size.xs, buttonStyles.variant.secondary)}
                >
                  {tx(locale, 'Add item', 'Agregar artículo')}
                </button>
                {itemRowCount > 1 ? (
                  <button
                    type="button"
                    onClick={() => setItemRowCount((count) => Math.max(1, count - 1))}
                    className={cx(buttonStyles.base, buttonStyles.size.xs, buttonStyles.variant.secondary)}
                  >
                    {tx(locale, 'Remove last', 'Quitar último')}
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
                        placeholder={tx(locale, 'Item name', 'Nombre del artículo')}
                        className={cx(controlClassName, 'h-9')}
                      />
                      <input
                        name={`item_${index}_unitPrice`}
                        defaultValue={item.unitPrice}
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder={tx(locale, 'Unit price', 'Precio unitario')}
                        className={cx(controlClassName, 'h-9')}
                      />
                      <input
                        name={`item_${index}_quantity`}
                        defaultValue={item.quantity}
                        type="number"
                        min="1"
                        step="1"
                        placeholder={tx(locale, 'Quantity', 'Cantidad')}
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
                        {tx(locale, 'Shared item', 'Artículo compartido')}
                      </label>
                      <input
                        name={`item_${index}_notes`}
                        defaultValue={item.notes}
                        placeholder={tx(locale, 'Notes (optional)', 'Notas (opcional)')}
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
                        <p className="text-caption-1-semibold text-text-secondary">{tx(locale, 'Pre-assign users (optional)', 'Preasignar usuarios (opcional)')}</p>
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
                          {tx(
                            locale,
                            'Non-shared items allow one assignee. Shared items split equally across selected assignees.',
                            'Los artículos no compartidos permiten un solo asignado. Los compartidos se dividen en partes iguales entre los asignados.',
                          )}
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
              <MemberRow key={member.user_id} member={member} splitType={splitType} values={state.values} locale={locale} />
            ))}
          </div>
        </Collapsible>

        {!state.success && state.message ? (
          <Alert tone="error">{state.message}</Alert>
        ) : null}

        <div className="flex justify-end">
          <FormSubmit leadingIcon={RiCheckLine} pendingText={tx(locale, 'Saving expense...', 'Guardando gasto...')}>
            {tx(locale, 'Save changes', 'Guardar cambios')}
          </FormSubmit>
        </div>
      </form>

      <form
        action={deleteFormAction}
        onSubmit={(event) => {
          if (!window.confirm(tx(locale, 'Delete this expense permanently?', '¿Eliminar este gasto permanentemente?'))) {
            event.preventDefault();
          }
        }}
        className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border-error-default bg-background-primary-default p-5 shadow-xs sm:p-6"
      >
        <input type="hidden" name="locale" value={locale} />
        <div>
          <h2 className="text-headline-semibold text-text-error-primary">{tx(locale, 'Danger zone', 'Zona de peligro')}</h2>
          <p className="text-body-regular text-text-secondary">{tx(locale, 'This cannot be undone.', 'Esto no se puede deshacer.')}</p>
        </div>
        <FormSubmit variant="danger" leadingIcon={RiDeleteBinLine} pendingText={tx(locale, 'Deleting...', 'Eliminando...')}>
          {tx(locale, 'Delete expense', 'Eliminar gasto')}
        </FormSubmit>
      </form>
    </div>
  );
}
