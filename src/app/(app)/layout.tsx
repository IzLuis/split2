import { ensureProfileAndClient } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/server';
import { AppNav } from '@/components/app-nav';
import { signOutAction } from './app/actions';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, supabase } = await ensureProfileAndClient();
  const locale = await getRequestLocale();
  let incomingFriendRequests = 0;

  const pendingIncoming = await supabase
    .from('friend_requests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
    .eq('addressee_id', user.id);

  if (!pendingIncoming.error) {
    incomingFriendRequests = pendingIncoming.count ?? 0;
  }

  return (
    <div className="app-shell-bg min-h-screen">
      <AppNav
        locale={locale}
        email={user.email ?? ''}
        incomingFriendRequests={incomingFriendRequests}
        signOutAction={signOutAction}
      />
      <main className="animate-enter mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">{children}</main>
    </div>
  );
}
