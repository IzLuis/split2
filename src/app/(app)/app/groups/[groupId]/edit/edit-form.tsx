'use client';

import { useActionState, type ReactNode } from 'react';
import { useActionToast } from '@/components/action-toast';
import { FormSubmit } from '@/components/form-submit';
import { PageHeader } from '@/components/page-header';
import { RiCheckLine, RiDeleteBinLine, RiInformationLine, RiTeamLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import {
  CheckboxRow,
  Field,
  fieldLabelClassName,
  SelectInput,
  TextArea,
  TextInput,
} from '@/components/ui/form-controls';
import { Alert, Card, CardHeader } from '@/components/ui/surface';
import { cx } from '@/utils/cx';
import type { FriendProfile } from '@/lib/friends';
import { tx, type Locale } from '@/lib/i18n/shared';
import type { GroupMember } from '@/lib/types';
import { deleteGroupAction, type EditGroupFormState } from './actions';

export function EditGroupForm({
  groupId,
  updateAction,
  initialState,
  availableProfiles,
  dummyMembers,
  replacementProfiles,
  settleAllSlot,
  locale,
}: {
  groupId: string;
  updateAction: (state: EditGroupFormState, formData: FormData) => Promise<EditGroupFormState>;
  initialState: EditGroupFormState;
  availableProfiles: FriendProfile[];
  dummyMembers: GroupMember[];
  replacementProfiles: FriendProfile[];
  settleAllSlot?: ReactNode;
  locale: Locale;
}) {
  const [state, formAction] = useActionState(updateAction, initialState);
  useActionToast(state);
  const deleteAction = deleteGroupAction.bind(null, groupId);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        backHref={`/app/groups/${groupId}`}
        backLabel={tx(locale, 'Back to group', 'Volver al grupo')}
        title={tx(locale, 'Edit group', 'Editar grupo')}
      />

      <form action={formAction} className="flex flex-col gap-6">
        <Card className="flex flex-col gap-4">
          <CardHeader icon={RiInformationLine} title={tx(locale, 'Details', 'Detalles')} />
          <Field label={tx(locale, 'Group name', 'Nombre del grupo')}>
            <TextInput required name="name" defaultValue={state.values.name} />
          </Field>

          <Field label={tx(locale, 'Description', 'Descripción')}>
            <TextArea name="description" defaultValue={state.values.description} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tx(locale, 'Default currency', 'Moneda predeterminada')}>
              <SelectInput name="defaultCurrency" defaultValue={state.values.defaultCurrency}>
                <option value="USD">USD</option>
                <option value="MXN">MXN</option>
              </SelectInput>
            </Field>

            <Field label={tx(locale, 'Calculation mode', 'Modo de cálculo')}>
              <SelectInput name="calculationMode" defaultValue={state.values.calculationMode}>
                <option value="normal">{tx(locale, 'Normal', 'Normal')}</option>
                <option value="reduced">{tx(locale, 'Reduced transfers', 'Transferencias reducidas')}</option>
              </SelectInput>
            </Field>
          </div>
        </Card>

        <Card className="flex flex-col gap-4">
          <CardHeader icon={RiTeamLine} title={tx(locale, 'People', 'Personas')} />

          <fieldset className="flex flex-col gap-2">
            <legend className={cx(fieldLabelClassName, 'mb-2')}>
              {tx(locale, 'Members (friends + current)', 'Miembros (amigos + actuales)')}
            </legend>
            {availableProfiles.length === 0 ? (
              <p className="rounded-2xl bg-background-secondary-default px-4 py-3 text-body-regular text-text-secondary">
                {tx(locale, 'No members available.', 'No hay miembros disponibles.')}
              </p>
            ) : (
              <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                {availableProfiles.map((profile) => {
                  const label = profile.full_name?.trim() || profile.username?.trim() || profile.email;
                  return (
                    <CheckboxRow
                      key={profile.email}
                      variant="card"
                      name="memberEmails"
                      value={profile.email}
                      defaultChecked={state.values.memberEmails.includes(profile.email.toLowerCase())}
                      description={label !== profile.email ? profile.email : undefined}
                    >
                      {label}
                    </CheckboxRow>
                  );
                })}
              </div>
            )}
          </fieldset>

          <Field
            label={tx(locale, 'Invite by email (optional)', 'Invitar por correo (opcional)')}
            hint={tx(
              locale,
              'If the email is not registered yet, a Supabase invite email is sent and the member is marked as pending.',
              'Si el correo aún no está registrado, se envía una invitación de Supabase y el miembro se marca como pendiente.',
            )}
          >
            <TextArea
              name="inviteEmails"
              defaultValue={state.values.inviteEmails}
              placeholder={tx(locale, 'friend1@email.com, friend2@email.com', 'amigo1@email.com, amigo2@email.com')}
            />
          </Field>

          <Field
            label={tx(locale, 'Add placeholder members (optional)', 'Agregar miembros temporales (opcional)')}
            hint={tx(
              locale,
              'Placeholders can be replaced later with real users and keep their history.',
              'Los temporales se pueden reemplazar luego por usuarios reales conservando su historial.',
            )}
          >
            <TextArea
              name="dummyMembers"
              defaultValue={state.values.dummyMembers}
              placeholder={tx(locale, 'Alex without app, Cousin Paco', 'Alex sin app, Primo Paco')}
            />
          </Field>

          {dummyMembers.length > 0 ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-status-yellow-background p-4">
              <div>
                <h3 className="text-body-semibold text-status-yellow-text">
                  {tx(locale, 'Replace placeholder members', 'Reemplazar miembros temporales')}
                </h3>
                <p className="text-caption-1-medium text-status-yellow-text">
                  {tx(
                    locale,
                    'Choose a real user to transfer each placeholder history.',
                    'Elige un usuario real para transferir el historial de cada temporal.',
                  )}
                </p>
              </div>
              {dummyMembers.map((dummyMember) => (
                <Field
                  key={dummyMember.user_id}
                  label={dummyMember.profiles?.full_name || tx(locale, 'Placeholder member', 'Miembro temporal')}
                  className="rounded-xl bg-background-primary-default p-3"
                >
                  <SelectInput name={`replaceDummy_${dummyMember.user_id}`} defaultValue="">
                    <option value="">{tx(locale, 'Keep placeholder', 'Mantener temporal')}</option>
                    {replacementProfiles.map((profile) => {
                      const label = profile.full_name?.trim() || profile.username?.trim() || profile.email;
                      return (
                        <option key={`${dummyMember.user_id}-${profile.id}`} value={profile.id}>
                          {label}
                        </option>
                      );
                    })}
                  </SelectInput>
                </Field>
              ))}
            </div>
          ) : null}
        </Card>

        {!state.success && state.message ? <Alert tone="error">{state.message}</Alert> : null}

        <div className="flex justify-end">
          <FormSubmit leadingIcon={RiCheckLine} pendingText={tx(locale, 'Saving group...', 'Guardando grupo...')}>
            {tx(locale, 'Save changes', 'Guardar cambios')}
          </FormSubmit>
        </div>
      </form>

      {settleAllSlot}

      <form
        action={deleteAction}
        onSubmit={(event) => {
          if (
            !window.confirm(
              tx(
                locale,
                'Delete this group permanently? This will remove expenses and settlements.',
                '¿Eliminar este grupo permanentemente? Esto eliminará gastos y pagos.',
              ),
            )
          ) {
            event.preventDefault();
          }
        }}
      >
        <Card className="flex flex-wrap items-center justify-between gap-4 border-border-error-default">
          <div>
            <h2 className="text-headline-semibold text-text-error-primary">{tx(locale, 'Danger zone', 'Zona de peligro')}</h2>
            <p className="text-body-regular text-text-secondary">{tx(locale, 'This cannot be undone.', 'Esto no se puede deshacer.')}</p>
          </div>
          <Button type="submit" variant="danger" leadingIcon={RiDeleteBinLine}>
            {tx(locale, 'Delete group', 'Eliminar grupo')}
          </Button>
        </Card>
      </form>
    </div>
  );
}
