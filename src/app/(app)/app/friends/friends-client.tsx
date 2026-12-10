'use client';

import { useActionState } from 'react';
import { FormSubmit } from '@/components/form-submit';
import { PageHeader } from '@/components/page-header';
import {
  RiCheckLine,
  RiInboxArchiveLine,
  RiSendPlaneLine,
  RiTimeLine,
  RiUserAddLine,
  RiUserHeartLine,
  RiUserUnfollowLine,
} from '@remixicon/react';
import { MemberAvatar } from '@/components/member-avatar';
import { resolveMemberColorIndex } from '@/lib/member-colors';
import { Counter } from '@/components/base/badges/counter';
import { Button } from '@/components/base/buttons/button';
import { Field, TextInput } from '@/components/ui/form-controls';
import { Alert, Card, CardHeader, EmptyState } from '@/components/ui/surface';
import { translateMessage, tx, type Locale } from '@/lib/i18n/shared';
import type { FriendProfile, FriendRequestWithProfiles } from '@/lib/friends';
import { formatDate } from '@/lib/utils';
import {
  acceptFriendRequestAction,
  cancelFriendRequestAction,
  declineFriendRequestAction,
  removeFriendAction,
  sendFriendRequestAction,
  type AddFriendFormState,
} from './actions';

function friendLabel(friend: FriendProfile) {
  return friend.full_name?.trim() || friend.username?.trim() || friend.email;
}

function friendHandle(friend: FriendProfile) {
  return friend.username ? `@${friend.username}` : friend.email;
}

export function FriendsClient({
  locale,
  initialState,
  incomingRequests,
  outgoingRequests,
  friends,
}: {
  locale: Locale;
  initialState: AddFriendFormState;
  incomingRequests: FriendRequestWithProfiles[];
  outgoingRequests: FriendRequestWithProfiles[];
  friends: FriendProfile[];
}) {
  const [state, action] = useActionState(sendFriendRequestAction, initialState);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title={tx(locale, 'Friends', 'Amigos')}
        description={tx(
          locale,
          'Add friends by email/username to quickly invite them into new groups.',
          'Agrega amigos por correo/nombre de usuario para invitarlos rápidamente a nuevos grupos.',
        )}
      />

      <Card>
        <CardHeader icon={RiUserAddLine} title={tx(locale, 'Add friend', 'Agregar amigo')} />
        <form action={action} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field label={tx(locale, 'Email or username', 'Correo o nombre de usuario')} className="flex-1">
              <TextInput
                name="identifier"
                placeholder={tx(locale, 'friend@email.com or username', 'amigo@email.com o usuario')}
                defaultValue={state.values.identifier}
                autoComplete="off"
              />
            </Field>
            <FormSubmit leadingIcon={RiSendPlaneLine} pendingText={tx(locale, 'Sending request...', 'Enviando solicitud...')}>
              {tx(locale, 'Send request', 'Enviar solicitud')}
            </FormSubmit>
          </div>

          {state.error ? <Alert tone="error">{translateMessage(state.error, locale)}</Alert> : null}
          {state.success ? <Alert tone="success">{translateMessage(state.success, locale)}</Alert> : null}
        </form>
      </Card>

      {incomingRequests.length > 0 || outgoingRequests.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader
              icon={RiInboxArchiveLine}
              title={tx(locale, 'Incoming requests', 'Solicitudes recibidas')}
              actions={incomingRequests.length > 0 ? <Counter color="primary">{incomingRequests.length}</Counter> : undefined}
            />
            {incomingRequests.length === 0 ? (
              <p className="mt-4 text-body-regular text-text-secondary">{tx(locale, 'No incoming requests.', 'No hay solicitudes recibidas.')}</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-separator-border">
                {incomingRequests.map((request) => (
                  <li key={request.id} className="flex flex-col gap-3 py-3">
                    <PersonRow
                      friend={request.requester}
                      meta={`${tx(locale, 'Requested on', 'Solicitada el')} ${formatDate(request.created_at, locale)}`}
                    />
                    <div className="flex items-center gap-2 ps-11">
                      <form action={acceptFriendRequestAction.bind(null, request.id)}>
                        <Button type="submit" size="small" leadingIcon={RiCheckLine}>
                          {tx(locale, 'Accept', 'Aceptar')}
                        </Button>
                      </form>
                      <form action={declineFriendRequestAction.bind(null, request.id)}>
                        <Button type="submit" size="small" variant="secondary">
                          {tx(locale, 'Decline', 'Rechazar')}
                        </Button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={RiTimeLine} title={tx(locale, 'Outgoing requests', 'Solicitudes enviadas')} />
            {outgoingRequests.length === 0 ? (
              <p className="mt-4 text-body-regular text-text-secondary">{tx(locale, 'No pending outgoing requests.', 'No hay solicitudes enviadas pendientes.')}</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-separator-border">
                {outgoingRequests.map((request) => (
                  <li key={request.id} className="flex items-center justify-between gap-3 py-3">
                    <PersonRow
                      friend={request.addressee}
                      meta={`${tx(locale, 'Requested on', 'Solicitada el')} ${formatDate(request.created_at, locale)}`}
                    />
                    <form action={cancelFriendRequestAction.bind(null, request.id)}>
                      <Button type="submit" size="small" variant="ghost">
                        {tx(locale, 'Cancel request', 'Cancelar solicitud')}
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      <Card>
        <CardHeader
          icon={RiUserHeartLine}
          title={tx(locale, 'Your friends', 'Tus amigos')}
          actions={friends.length > 0 ? <Counter>{friends.length}</Counter> : undefined}
        />
        {friends.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={RiUserHeartLine}
            title={tx(locale, 'No friends yet.', 'Aún no tienes amigos.')}
          />
        ) : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {friends.map((friend) => (
              <li
                key={friend.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border-button-default px-3 py-2.5"
              >
                <PersonRow friend={friend} />
                <form action={removeFriendAction.bind(null, friend.id)}>
                  <Button
                    type="submit"
                    size="small"
                    variant="ghost"
                    iconOnly
                    leadingIcon={RiUserUnfollowLine}
                    aria-label={`${tx(locale, 'Remove', 'Eliminar')} ${friendLabel(friend)}`}
                    title={tx(locale, 'Remove', 'Eliminar')}
                    className="text-text-destructive"
                  />
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function PersonRow({ friend, meta }: { friend: FriendProfile; meta?: string }) {
  const label = friendLabel(friend);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <MemberAvatar name={label} colorIndex={resolveMemberColorIndex(friend.id, friend.color_index)} />
      <div className="min-w-0">
        <p className="truncate text-body-semibold text-text-primary">{label}</p>
        <p className="truncate text-caption-1-medium text-text-secondary" dir="ltr">{friendHandle(friend)}</p>
        {meta ? <p className="text-caption-1-regular text-text-tertiary">{meta}</p> : null}
      </div>
    </div>
  );
}
