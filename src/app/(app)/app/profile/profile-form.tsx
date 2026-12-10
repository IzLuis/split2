'use client';

import { useActionState } from 'react';
import { FormSubmit } from '@/components/form-submit';
import { RiCheckLine, RiUserSettingsLine } from '@remixicon/react';
import { Field, TextInput } from '@/components/ui/form-controls';
import { Alert, Card, CardHeader } from '@/components/ui/surface';
import { tx, type Locale } from '@/lib/i18n/shared';
import type { ProfileFormState } from './actions';
import { updateProfileAction } from './actions';

function translateProfileStateMessage(locale: Locale, message: string) {
  if (locale !== 'es') return message;

  if (message === 'Name is required.') return 'El nombre es obligatorio.';
  if (message === 'That username is already taken.') return 'Ese nombre de usuario ya está en uso.';
  if (message === 'Profile updated.') return 'Perfil actualizado.';
  if (message === 'Could not update profile: new row violates row-level security policy for table "profiles"') {
    return 'No se pudo actualizar el perfil: no estás autorizado para hacer esto.';
  }
  if (
    message ===
    'Username must be 3-30 characters and use only lowercase letters, numbers, or underscores.'
  ) {
    return 'El nombre de usuario debe tener 3-30 caracteres y usar solo letras minúsculas, números o guiones bajos.';
  }
  if (message.startsWith('Could not update profile:')) {
    return message.replace('Could not update profile:', 'No se pudo actualizar el perfil:');
  }

  return message;
}

export function ProfileForm({
  initialState,
  email,
  locale,
}: {
  initialState: ProfileFormState;
  email: string;
  locale: Locale;
}) {
  const [state, action] = useActionState(updateProfileAction, initialState);

  return (
    <Card>
      <CardHeader icon={RiUserSettingsLine} title={tx(locale, 'Account', 'Cuenta')} />
      <form action={action} className="mt-5 flex flex-col gap-4">
        <Field label={tx(locale, 'Email', 'Correo')}>
          <TextInput value={email} disabled readOnly dir="ltr" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx(locale, 'Name', 'Nombre')}>
            <TextInput name="fullName" required defaultValue={state.values.fullName} autoComplete="name" />
          </Field>

          <Field
            label={tx(locale, 'Username', 'Nombre de usuario')}
            hint={tx(locale, '3-30 chars, lowercase letters, numbers, underscores.', '3-30 caracteres, letras minúsculas, números y guiones bajos.')}
          >
            <TextInput name="username" defaultValue={state.values.username} placeholder="example_user" autoComplete="username" />
          </Field>
        </div>

        {state.error ? <Alert tone="error">{translateProfileStateMessage(locale, state.error)}</Alert> : null}
        {state.success ? <Alert tone="success">{translateProfileStateMessage(locale, state.success)}</Alert> : null}

        <div className="flex justify-end">
          <FormSubmit leadingIcon={RiCheckLine} pendingText={tx(locale, 'Saving profile...', 'Guardando perfil...')}>
            {tx(locale, 'Save profile', 'Guardar perfil')}
          </FormSubmit>
        </div>
      </form>
    </Card>
  );
}
