import {
  RiBarChartBoxLine,
  RiDashboard3Line,
  RiGroupLine,
  RiReceiptLine,
  RiScan2Line,
  RiVipCrown2Line,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { PageHeader } from '@/components/page-header';
import { LinkButton } from '@/components/ui/link-button';
import { Alert, Card, CardHeader, Inset, StatTile } from '@/components/ui/surface';
import { ensureProfileAndClient } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/server';
import { resolveLocale, tx } from '@/lib/i18n/shared';
import { getProfileStats, isIzLuisAdmin, sortCurrencyTotals } from '@/lib/stats';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { ProfileFormState } from './actions';
import { ProfileForm } from './profile-form';
import { NotificationSettingsForm } from './notification-settings-form';
import type { NotificationSettingsState } from './notification-actions';
import { MemberColorPicker } from './member-color-picker';
import { ProfileCharts } from './profile-charts';
import { AnimatedNumber } from '@/components/animated-number';
import { loadMemberColorIndexes } from '@/lib/member-colors';

export default async function ProfilePage() {
  const locale = await getRequestLocale();
  const { user, supabase } = await ensureProfileAndClient();

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('full_name, username, email')
    .eq('id', user.id)
    .single();

  if (error) {
    throw new Error(`Could not load profile: ${error.message}`);
  }

  const initialState: ProfileFormState = {
    error: null,
    success: null,
    values: {
      fullName: profile?.full_name ?? '',
      username: profile?.username ?? '',
    },
  };

  // Separate query so the page still works before migration 031 adds these columns.
  const { data: emailPrefs, error: emailPrefsError } = await supabase
    .from('profiles')
    .select('email_notifications, preferred_locale')
    .eq('id', user.id)
    .maybeSingle();

  const notificationState: NotificationSettingsState | null = emailPrefsError
    ? null
    : {
      error: null,
      success: null,
      timestamp: 0,
      values: {
        emailNotifications: emailPrefs?.email_notifications !== false,
        preferredLocale: emailPrefs?.preferred_locale ? resolveLocale(emailPrefs.preferred_locale) : locale,
      },
    };

  const myColor = (await loadMemberColorIndexes(supabase, [user.id])).get(user.id) ?? 0;

  let statsError: string | null = null;
  let stats: Awaited<ReturnType<typeof getProfileStats>> | null = null;
  try {
    stats = await getProfileStats(supabase, user.id);
  } catch (statsLoadError) {
    statsError = statsLoadError instanceof Error ? statsLoadError.message : 'Could not load profile stats.';
  }

  const isAdmin = isIzLuisAdmin({
    username: profile?.username,
    full_name: profile?.full_name,
    email: profile?.email ?? user.email ?? null,
  });

  const itemizedRatio = stats && stats.createdExpensesCount > 0
    ? Math.round((stats.itemizedExpensesCount / stats.createdExpensesCount) * 100)
    : 0;

  const currencyList = (totals: Record<string, number>, keyPrefix: string) => {
    const rows = sortCurrencyTotals(totals);
    if (rows.length === 0) {
      return <p className="mt-2 text-title-2-medium text-text-tertiary">—</p>;
    }
    return (
      <ul className="mt-2 flex flex-col gap-1">
        {rows.map(([currency, amount]) => (
          <li key={`${keyPrefix}-${currency}`} className="text-title-2-semibold tabular-nums text-text-primary">
            {formatCurrency(amount, currency)}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={tx(locale, 'Your profile', 'Tu perfil')}
        actions={isAdmin ? (
          <LinkButton href="/app/admin/stats" variant="secondary" leadingIcon={RiBarChartBoxLine}>
            {tx(locale, 'View global admin stats', 'Ver estadísticas globales')}
          </LinkButton>
        ) : undefined}
      />

      <ProfileForm initialState={initialState} email={user.email ?? ''} locale={locale} />

      {notificationState ? (
        <NotificationSettingsForm initialState={notificationState} locale={locale} />
      ) : null}

      <MemberColorPicker
        initialColor={myColor}
        name={profile?.full_name || profile?.username || user.email || '?'}
        locale={locale}
      />

      <Card>
        <CardHeader
          icon={RiDashboard3Line}
          title={tx(locale, 'Your stats dashboard', 'Dashboard de estadísticas')}
          description={tx(
            locale,
            'A quick snapshot of your activity, spending, and balance impact.',
            'Un resumen visual de tu actividad, tus gastos y tu impacto en balances.',
          )}
        />

        {statsError ? (
          <Alert tone="error" className="mt-5">{statsError}</Alert>
        ) : stats ? (
          <div className="mt-5 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile icon={RiGroupLine} label={tx(locale, 'Active groups', 'Grupos activos')} value={<AnimatedNumber value={stats.groupsCount} />} />
              <StatTile icon={RiVipCrown2Line} label={tx(locale, 'Groups owned', 'Grupos que administras')} value={<AnimatedNumber value={stats.ownedGroupsCount} />} />
              <StatTile icon={RiReceiptLine} label={tx(locale, 'Expenses created', 'Gastos creados')} value={<AnimatedNumber value={stats.createdExpensesCount} />} />
              <StatTile icon={RiScan2Line} label={tx(locale, 'OCR scans', 'Escaneos OCR')} value={<AnimatedNumber value={stats.ocrScansCount} />} />
            </div>

            <ProfileCharts
              monthlyByCurrency={stats.monthlyByCurrency}
              sharesByGroup={stats.sharesByGroup}
              splitTypeCounts={stats.splitTypeCounts}
              locale={locale}
            />

            <div className="grid gap-3 lg:grid-cols-3">
              <Inset>
                <p className="text-body-medium text-text-secondary">{tx(locale, 'Total paid', 'Total pagado')}</p>
                {currencyList(stats.paidTotalsByCurrency, 'paid')}
              </Inset>

              <Inset>
                <p className="text-body-medium text-text-secondary">{tx(locale, 'Your shares', 'Tus consumos')}</p>
                {currencyList(stats.shareTotalsByCurrency, 'shares')}
              </Inset>

              <Inset>
                <p className="text-body-medium text-text-secondary">{tx(locale, 'Net balance impact', 'Impacto neto')}</p>
                {sortCurrencyTotals(stats.netTotalsByCurrency).length === 0 ? (
                  <p className="mt-2 text-title-2-medium text-text-tertiary">—</p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {sortCurrencyTotals(stats.netTotalsByCurrency).map(([currency, amount]) => (
                      <li key={`net-${currency}`} className="flex flex-wrap items-center gap-2">
                        <span className="text-title-2-semibold tabular-nums text-text-primary">
                          {formatCurrency(Math.abs(amount), currency)}
                        </span>
                        <Chip variant="caption" color={amount >= 0 ? 'lime' : 'rose'}>
                          {amount >= 0
                            ? tx(locale, 'in your favor', 'a tu favor')
                            : tx(locale, 'against you', 'en tu contra')}
                        </Chip>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-caption-1-regular text-text-tertiary">
                  {tx(
                    locale,
                    'Paid - shares + settlements received - settlements paid',
                    'Pagado - consumos + pagos recibidos - pagos enviados',
                  )}
                </p>
              </Inset>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Inset>
                <p className="text-body-medium text-text-secondary">{tx(locale, 'Itemized usage', 'Uso de itemizados')}</p>
                <p className="mt-1 text-title-2-semibold text-text-primary">{itemizedRatio}%</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-chart-track">
                  <div className="h-full rounded-full bg-button-primary transition-[width] duration-500" style={{ width: `${itemizedRatio}%` }} />
                </div>
                <p className="mt-2 text-caption-1-medium text-text-tertiary">
                  {stats.itemizedExpensesCount}/{stats.createdExpensesCount}{' '}
                  {tx(locale, 'expenses are itemized', 'gastos son itemizados')}
                </p>
              </Inset>

              <Inset>
                <p className="text-body-medium text-text-secondary">{tx(locale, 'Settlement activity', 'Actividad de pagos')}</p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-background-primary-default p-3">
                    <p className="text-caption-1-medium text-text-secondary">{tx(locale, 'Paid', 'Pagaste')}</p>
                    <AnimatedNumber value={stats.settlementsPaidCount} className="mt-0.5 block text-title-1-medium tabular-nums text-text-primary" />
                  </div>
                  <div className="rounded-xl bg-background-primary-default p-3">
                    <p className="text-caption-1-medium text-text-secondary">{tx(locale, 'Received', 'Recibiste')}</p>
                    <AnimatedNumber value={stats.settlementsReceivedCount} className="mt-0.5 block text-title-1-medium tabular-nums text-text-primary" />
                  </div>
                </div>
              </Inset>
            </div>

            <div className="grid gap-3">
              <Inset>
                <p className="text-body-medium text-text-secondary">{tx(locale, 'Your biggest expense', 'Tu gasto más grande')}</p>
                {stats.largestExpense ? (
                  <>
                    <p className="mt-1 text-headline-semibold text-text-primary">
                      {formatCurrency(stats.largestExpense.amountCents, stats.largestExpense.currency)}
                    </p>
                    <p className="text-caption-1-medium text-text-secondary">
                      {stats.largestExpense.title} · {formatDate(stats.largestExpense.date, locale)}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-headline-semibold text-text-tertiary">—</p>
                )}
              </Inset>
            </div>
          </div>
        ) : (
          <p className="mt-5 text-body-regular text-text-secondary">
            {tx(locale, 'No stats yet.', 'Aún no hay estadísticas.')}
          </p>
        )}
      </Card>
    </div>
  );
}
