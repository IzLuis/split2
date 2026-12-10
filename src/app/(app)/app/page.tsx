import type { CSSProperties } from 'react';
import Link from 'next/link';
import { RiAddLine, RiArrowRightSLine, RiGroupLine } from '@remixicon/react';
import { ensureProfile } from '@/lib/auth';
import { getUserGroups } from '@/lib/group-data';
import { getRequestLocale } from '@/lib/i18n/server';
import { tx } from '@/lib/i18n/shared';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { RoleBadge } from '@/components/role-badge';
import { PageHeader } from '@/components/page-header';
import { LinkButton } from '@/components/ui/link-button';
import { EmptyState } from '@/components/ui/surface';

export default async function DashboardPage() {
  const locale = await getRequestLocale();
  const user = await ensureProfile();
  const client = await createSupabaseServerClient();
  const groups = await getUserGroups(client, user.id);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={tx(locale, 'Your groups', 'Tus grupos')}
        description={tx(
          locale,
          'Track expenses with friends, family, and trips.',
          'Controla gastos con amigos, familia y viajes.',
        )}
        actions={
          <LinkButton href="/app/groups/new" leadingIcon={RiAddLine}>
            {tx(locale, 'New group', 'Nuevo grupo')}
          </LinkButton>
        }
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={RiGroupLine}
          title={tx(locale, 'No groups yet', 'Aún no tienes grupos')}
          description={tx(
            locale,
            'Create your first group to start adding shared expenses.',
            'Crea tu primer grupo para comenzar a registrar gastos compartidos.',
          )}
          action={
            <LinkButton href="/app/groups/new" leadingIcon={RiAddLine}>
              {tx(locale, 'Create your first group', 'Crea tu primer grupo')}
            </LinkButton>
          }
          className="bg-background-primary-default py-12"
        />
      ) : (
        <div className="animate-stagger grid gap-4 sm:grid-cols-2">
          {groups.map((group, index) => (
            <Link
              key={group.id}
              href={`/app/groups/${group.id}`}
              style={{ '--i': index } as CSSProperties}
              className="hover-lift group flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs outline-none hover:border-border-button-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default text-headline-semibold text-text-primary">
                  {(group.name.trim()[0] ?? '#').toUpperCase()}
                </span>
                <RoleBadge role={group.role} locale={locale} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-title-3-semibold text-text-primary">{group.name}</p>
                <p className="mt-0.5 line-clamp-2 text-body-regular text-text-secondary">
                  {group.description || tx(locale, 'No description', 'Sin descripción')}
                </p>
              </div>
              <span className="mt-auto inline-flex items-center gap-0.5 text-body-medium text-text-secondary transition-colors group-hover:text-text-primary">
                {tx(locale, 'Open group', 'Abrir grupo')}
                <RiArrowRightSLine className="size-4 rtl:-scale-x-100" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
