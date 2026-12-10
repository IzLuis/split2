'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useActionToast } from '@/components/action-toast';
import { FormSubmit } from '@/components/form-submit';
import { PageHeader } from '@/components/page-header';
import { RiCheckLine, RiInformationLine, RiUserAddLine } from '@remixicon/react';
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
import { createGroupAction, type CreateGroupFormState } from './actions';

const initialState: CreateGroupFormState = {
  success: false,
  message: '',
  timestamp: 0,
  values: {
    name: '',
    description: '',
    defaultCurrency: 'USD',
    calculationMode: 'normal',
    memberEmails: [],
    inviteEmails: '',
    dummyMembers: '',
  },
};

export function NewGroupForm({
  availableProfiles,
  locale,
}: {
  availableProfiles: FriendProfile[];
  locale: Locale;
}) {
  const [state, action] = useActionState(createGroupAction, initialState);
  useActionToast(state);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        backHref="/app"
        backLabel={tx(locale, 'Back to dashboard', 'Volver al panel')}
        title={tx(locale, 'Create group', 'Crear grupo')}
        description={tx(locale, 'Create your group and select who is part of it.', 'Crea tu grupo y selecciona quién forma parte de él.')}
      />

      <form action={action} className="flex flex-col gap-6">
        <Card className="flex flex-col gap-4">
          <CardHeader icon={RiInformationLine} title={tx(locale, 'Details', 'Detalles')} />
          <Field label={tx(locale, 'Group name', 'Nombre del grupo')}>
            <TextInput
              required
              name="name"
              defaultValue={state.values.name}
              placeholder={tx(locale, 'Cancun Trip', 'Viaje a Cancún')}
            />
          </Field>

          <Field label={tx(locale, 'Description (optional)', 'Descripción (opcional)')}>
            <TextArea
              name="description"
              defaultValue={state.values.description}
              placeholder={tx(locale, 'Spring break expenses', 'Gastos de vacaciones')}
            />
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
          <CardHeader
            icon={RiUserAddLine}
            title={tx(locale, 'People', 'Personas')}
            description={tx(locale, 'Pick friends, invite by email or add placeholders.', 'Elige amigos, invita por correo o agrega temporales.')}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className={cx(fieldLabelClassName, 'mb-2')}>{tx(locale, 'Invite friends', 'Invitar amigos')}</legend>
            {availableProfiles.length === 0 ? (
              <p className="rounded-2xl bg-background-secondary-default px-4 py-3 text-body-regular text-text-secondary">
                {tx(locale, 'No friends yet. Add friends from the', 'Aún no tienes amigos. Agrégalos desde')}{' '}
                <Link href="/app/friends" className="text-text-primary underline underline-offset-2">
                  {tx(locale, 'Friends page', 'la página de Amigos')}
                </Link>{' '}
                {tx(locale, 'first.', 'primero.')}
              </p>
            ) : (
              <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                {availableProfiles.map((profile) => {
                  const checked = state.values.memberEmails.includes(profile.email.toLowerCase());
                  const label = profile.full_name?.trim() || profile.username?.trim() || profile.email;
                  return (
                    <CheckboxRow
                      key={profile.email}
                      variant="card"
                      name="memberEmails"
                      value={profile.email}
                      defaultChecked={checked}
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
              'If an email does not have an account yet, we will send an invite and mark that member as pending.',
              'Si un correo aún no tiene cuenta, enviaremos una invitación y el miembro quedará como pendiente.',
            )}
          >
            <TextArea
              name="inviteEmails"
              defaultValue={state.values.inviteEmails}
              placeholder={tx(locale, 'friend1@email.com, friend2@email.com', 'amigo1@email.com, amigo2@email.com')}
            />
          </Field>

          <Field
            label={tx(locale, 'Placeholder members (optional)', 'Miembros temporales (opcional)')}
            hint={tx(
              locale,
              'Add people without an account yet. You can replace placeholders with real users later.',
              'Agrega personas sin cuenta todavía. Luego podrás reemplazar los temporales por usuarios reales.',
            )}
          >
            <TextArea
              name="dummyMembers"
              defaultValue={state.values.dummyMembers}
              placeholder={tx(locale, 'Alex without app, Cousin Paco', 'Alex sin app, Primo Paco')}
            />
          </Field>
        </Card>

        {!state.success && state.message ? <Alert tone="error">{state.message}</Alert> : null}

        <div className="flex justify-end">
          <FormSubmit leadingIcon={RiCheckLine} pendingText={tx(locale, 'Creating group...', 'Creando grupo...')}>
            {tx(locale, 'Create group', 'Crear grupo')}
          </FormSubmit>
        </div>
      </form>
    </div>
  );
}
