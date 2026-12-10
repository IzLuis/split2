'use client';

import { useActionState } from 'react';
import { RiCheckLine, RiMailSettingsLine } from '@remixicon/react';
import { FormSubmit } from '@/components/form-submit';
import { CheckboxRow, Field, SelectInput } from '@/components/ui/form-controls';
import { Alert, Card, CardHeader } from '@/components/ui/surface';
import { tx, type Locale } from '@/lib/i18n/shared';
import {
  updateNotificationSettingsAction,
  type NotificationSettingsState,
} from './notification-actions';

function translateMessage(locale: Locale, message: string) {
  if (locale !== 'es') return message;
  if (message === 'Email settings saved.') return 'Preferencias de correo guardadas.';
  return message.replace('Could not save email settings:', 'No se pudieron guardar las preferencias:');
}

export function NotificationSettingsForm({
  initialState,
  locale,
}: {
  initialState: NotificationSettingsState;
  locale: Locale;
}) {
  const [state, action] = useActionState(updateNotificationSettingsAction, initialState);

  return (
    <Card>
      <CardHeader
        icon={RiMailSettingsLine}
        title={tx(locale, 'Email notifications', 'Avisos por correo')}
        description={tx(
          locale,
          'We email you when someone adds an expense you are part of, records a payment with you, sends you a friend request or reminds you of a balance.',
          'Te escribimos cuando alguien agrega un gasto en el que participas, registra un pago contigo, te manda una solicitud de amistad o te recuerda un saldo.',
        )}
      />
      <form key={state.timestamp} action={action} className="mt-5 flex flex-col gap-4">
        <CheckboxRow
          variant="card"
          name="emailNotifications"
          defaultChecked={state.values.emailNotifications}
          description={tx(
            locale,
            'Account emails (confirmations, invites) are always sent.',
            'Los correos de cuenta (confirmaciones, invitaciones) siempre se envían.',
          )}
        >
          {tx(locale, 'Send me activity emails', 'Quiero recibir avisos por correo')}
        </CheckboxRow>

        <Field label={tx(locale, 'Email language', 'Idioma de los correos')} className="sm:max-w-xs">
          <SelectInput name="preferredLocale" defaultValue={state.values.preferredLocale}>
            <option value="es">Español</option>
            <option value="en">English</option>
          </SelectInput>
        </Field>

        {state.error ? <Alert tone="error">{translateMessage(locale, state.error)}</Alert> : null}
        {state.success ? <Alert tone="success">{translateMessage(locale, state.success)}</Alert> : null}

        <div className="flex justify-end">
          <FormSubmit variant="secondary" leadingIcon={RiCheckLine} pendingText={tx(locale, 'Saving...', 'Guardando...')}>
            {tx(locale, 'Save preferences', 'Guardar preferencias')}
          </FormSubmit>
        </div>
      </form>
    </Card>
  );
}
