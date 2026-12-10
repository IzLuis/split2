'use client';

import { useActionState } from 'react';
import { RiLogoutBoxRLine } from '@remixicon/react';
import { useActionToast } from '@/components/action-toast';
import { Button } from '@/components/base/buttons/button';
import { tx, type Locale } from '@/lib/i18n/shared';
import { leaveGroupAction, type LeaveGroupActionState } from './actions';

const initialState: LeaveGroupActionState = {
  success: false,
  message: '',
  timestamp: 0,
  values: {},
};

export function LeaveGroupForm({
  groupId,
  locale,
}: {
  groupId: string;
  locale: Locale;
}) {
  const [state, formAction] = useActionState(leaveGroupAction.bind(null, groupId), initialState);
  useActionToast(state, { redirectMode: 'replace', refreshOnRedirect: true });

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          !window.confirm(
            tx(
              locale,
              'Leave this group? You will lose access to its details.',
              '¿Salir de este grupo? Perderás acceso a sus detalles.',
            ),
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <Button
        type="submit"
        variant="secondary"
        iconOnly
        leadingIcon={RiLogoutBoxRLine}
        aria-label={tx(locale, 'Leave group', 'Salir del grupo')}
        title={tx(locale, 'Leave group', 'Salir del grupo')}
        className="text-text-destructive"
      />
    </form>
  );
}
