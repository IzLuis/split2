import {
  RiBarChartBoxLine,
  RiLineChartLine,
  RiExchangeDollarLine,
  RiFileList3Line,
  RiFireLine,
  RiGhostLine,
  RiGroupLine,
  RiMoneyDollarCircleLine,
  RiReceiptLine,
  RiScan2Line,
  RiTeamLine,
  RiTrophyLine,
  RiUserLine,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { PageHeader } from '@/components/page-header';
import { Alert, Card, CardHeader, EmptyState, Inset, StatTile } from '@/components/ui/surface';
import { redirect } from 'next/navigation';
import { ensureProfileAndClient } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/server';
import { tx } from '@/lib/i18n/shared';
import {
  getGlobalAdminStats,
  isIzLuisAdmin,
  sortCurrencyTotals,
} from '@/lib/stats';
import { formatCurrency } from '@/lib/utils';
import { AnimatedNumber } from '@/components/animated-number';
import { AdminActivityChart, AdminRankedBars } from './admin-charts';

export default async function AdminStatsPage() {
  const locale = await getRequestLocale();
  const { user, supabase } = await ensureProfileAndClient();

  const profileResult = await supabase
    .from('profiles')
    .select('username, full_name, email')
    .eq('id', user.id)
    .maybeSingle();

  const allowed = !profileResult.error
    && isIzLuisAdmin({
      username: profileResult.data?.username,
      full_name: profileResult.data?.full_name,
      email: profileResult.data?.email ?? user.email ?? null,
    });

  if (!allowed) {
    redirect('/app');
  }

  const { stats, error } = await getGlobalAdminStats();

  const totalsLine = (totals: Record<string, number>) =>
    sortCurrencyTotals(totals)
      .map(([currency, amount]) => formatCurrency(amount, currency))
      .join(' + ');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        backHref="/app/profile"
        backLabel={tx(locale, 'Back to profile', 'Volver al perfil')}
        title={tx(locale, 'Global admin stats', 'Estadísticas globales')}
        description={tx(
          locale,
          'Private overview for IzLuis across all app data.',
          'Resumen privado para IzLuis de todos los datos de la app.',
        )}
        eyebrow={<Chip variant="caption" color="purple">Admin</Chip>}
      />

      {error ? (
        <Alert tone="error">{error}</Alert>
      ) : stats ? (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile icon={RiUserLine} label={tx(locale, 'Users', 'Usuarios')} value={<AnimatedNumber value={stats.usersCount} />} />
            <StatTile icon={RiGhostLine} label={tx(locale, 'Placeholder users', 'Usuarios temporales')} value={<AnimatedNumber value={stats.dummyUsersCount} />} />
            <StatTile icon={RiGroupLine} label={tx(locale, 'Groups', 'Grupos')} value={<AnimatedNumber value={stats.groupsCount} />} />
            <StatTile icon={RiTeamLine} label={tx(locale, 'Active memberships', 'Membresías activas')} value={<AnimatedNumber value={stats.activeMembershipsCount} />} />
            <StatTile icon={RiReceiptLine} label={tx(locale, 'Expenses', 'Gastos')} value={<AnimatedNumber value={stats.expensesCount} />} />
            <StatTile icon={RiFileList3Line} label={tx(locale, 'Itemized expenses', 'Gastos itemizados')} value={<AnimatedNumber value={stats.itemizedExpensesCount} />} />
            <StatTile icon={RiExchangeDollarLine} label={tx(locale, 'Settlements', 'Pagos')} value={<AnimatedNumber value={stats.settlementsCount} />} />
            <StatTile icon={RiScan2Line} label={tx(locale, 'OCR scans', 'Escaneos OCR')} value={<AnimatedNumber value={stats.ocrScansCount} />} />
          </div>

          <Card>
            <CardHeader
              icon={RiLineChartLine}
              title={tx(locale, 'Activity, last 12 months', 'Actividad, últimos 12 meses')}
              description={tx(locale, 'Records created per month across the app.', 'Registros por mes en toda la app.')}
            />
            <div className="mt-5">
              <AdminActivityChart monthlyActivity={stats.monthlyActivity} locale={locale} />
            </div>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader icon={RiMoneyDollarCircleLine} title={tx(locale, 'Expense totals by currency', 'Totales de gastos por moneda')} />
              <p className="mt-3 text-title-2-semibold tabular-nums text-text-primary">{totalsLine(stats.expenseTotalsByCurrency) || '—'}</p>
            </Card>
            <Card>
              <CardHeader icon={RiExchangeDollarLine} title={tx(locale, 'Settlement totals by currency', 'Totales de pagos por moneda')} />
              <p className="mt-3 text-title-2-semibold tabular-nums text-text-primary">{totalsLine(stats.settlementTotalsByCurrency) || '—'}</p>
            </Card>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Inset>
              <p className="text-body-medium text-text-secondary">{tx(locale, 'Pending invites', 'Invitaciones pendientes')}</p>
              <p className="mt-1 text-title-1-medium tabular-nums text-text-primary">{stats.pendingInvitesCount}</p>
            </Inset>
            <Inset>
              <p className="text-body-medium text-text-secondary">{tx(locale, 'Pending friend requests', 'Solicitudes de amistad pendientes')}</p>
              <p className="mt-1 text-title-1-medium tabular-nums text-text-primary">{stats.pendingFriendRequestsCount}</p>
            </Inset>
            <Inset>
              <p className="text-body-medium text-text-secondary">{tx(locale, 'Largest expense', 'Gasto más grande')}</p>
              {stats.largestExpense ? (
                <>
                  <p className="mt-1 text-title-1-medium tabular-nums text-text-primary">
                    {formatCurrency(stats.largestExpense.amountCents, stats.largestExpense.currency)}
                  </p>
                  <p className="text-caption-1-medium text-text-secondary">{stats.largestExpense.groupName}</p>
                </>
              ) : (
                <p className="mt-1 text-title-1-medium text-text-tertiary">—</p>
              )}
            </Inset>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader icon={RiTrophyLine} title={tx(locale, 'Top spenders', 'Mayores gastadores')} />
              <div className="mt-5">
                <AdminRankedBars
                  locale={locale}
                  items={stats.topSpenders.map((spender) => ({
                    key: spender.userId,
                    label: spender.label,
                    value: spender.expensesCount,
                    detail: totalsLine(spender.totalsByCurrency),
                  }))}
                />
              </div>
            </Card>

            <Card>
              <CardHeader icon={RiFireLine} title={tx(locale, 'Busiest groups', 'Grupos más activos')} />
              <div className="mt-5">
                <AdminRankedBars
                  locale={locale}
                  barClassName="bg-chart-3"
                  items={stats.busiestGroups.map((group) => ({
                    key: group.groupId,
                    label: group.label,
                    value: group.expensesCount,
                    detail: totalsLine(group.totalsByCurrency),
                  }))}
                />
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState icon={RiBarChartBoxLine} title={tx(locale, 'No stats available yet.', 'Aún no hay estadísticas disponibles.')} />
      )}
    </div>
  );
}
