import { Chip } from '@/components/base/badges/chip';
import { tx, type Locale } from '@/lib/i18n/shared';

export function RoleBadge({
  role,
  locale = 'en',
}: {
  role: 'owner' | 'member';
  locale?: Locale;
}) {
  return (
    <Chip variant="caption" color={role === 'owner' ? 'purple' : 'lime'}>
      {role === 'owner' ? tx(locale, 'Owner', 'Propietario') : tx(locale, 'Member', 'Miembro')}
    </Chip>
  );
}
