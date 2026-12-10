'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  RiGroupLine,
  RiLogoutBoxRLine,
  RiUserHeartLine,
  RiUserLine,
} from '@remixicon/react';
import type { ComponentType } from 'react';
import { Avatar } from '@/components/base/avatar/avatar';
import { Counter } from '@/components/base/badges/counter';
import {
  Dropdown,
  DropdownDivider,
  DropdownPopover,
  DropdownTrigger,
} from '@/components/base/dropdown/dropdown';
import { MENU_ITEM, MENU_ITEM_INTERACTIVE } from '@/components/base/dropdown/menu-styles';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { tx, type Locale } from '@/lib/i18n/shared';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

type NavItem = {
  href: string;
  label: string;
  icon: IconComponent;
  count?: number;
  isActive: (pathname: string) => boolean;
};

export function AppNav({
  locale,
  email,
  incomingFriendRequests,
  signOutAction,
}: {
  locale: Locale;
  email: string;
  incomingFriendRequests: number;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname() ?? '';
  const items: NavItem[] = [
    {
      href: '/app',
      label: tx(locale, 'Groups', 'Grupos'),
      icon: RiGroupLine,
      isActive: (path) => path === '/app' || path.startsWith('/app/groups'),
    },
    {
      href: '/app/friends',
      label: tx(locale, 'Friends', 'Amigos'),
      icon: RiUserHeartLine,
      count: incomingFriendRequests,
      isActive: (path) => path.startsWith('/app/friends'),
    },
    {
      href: '/app/profile',
      label: tx(locale, 'Profile', 'Perfil'),
      icon: RiUserLine,
      isActive: (path) => path.startsWith('/app/profile') || path.startsWith('/app/admin'),
    },
  ];
  const initials = (email.trim()[0] ?? '?').toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-separator-border bg-background-full/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link
          href="/app"
          className="flex shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <span className="flex size-8 items-center justify-center rounded-2lg bg-button-primary text-caption-1-bold text-text-white shadow-xs">
            S2
          </span>
          <span className="hidden text-headline-semibold text-text-primary sm:inline">Split2</span>
        </Link>

        <nav aria-label={tx(locale, 'Main', 'Principal')} className="flex flex-1 items-center gap-1">
          {items.map((item) => {
            const active = item.isActive(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-body-medium outline-none transition-colors',
                  'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  active
                    ? 'bg-background-secondary-default text-text-primary'
                    : 'text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary',
                )}
              >
                <Icon className={cx('size-[18px] shrink-0', active ? 'text-foreground-icon-primary' : 'text-foreground-icon-secondary')} aria-hidden />
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sr-only sm:hidden">{item.label}</span>
                {item.count && item.count > 0 ? (
                  <Counter
                    color="primary"
                    aria-label={tx(locale, `${item.count} pending`, `${item.count} pendientes`)}
                    className="max-sm:absolute max-sm:-end-1 max-sm:-top-1"
                  >
                    {item.count > 9 ? '9+' : item.count}
                  </Counter>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle appearance="segmented" size="small" className="hidden sm:inline-flex" />

        <Dropdown>
          <DropdownTrigger
            aria-label={tx(locale, 'Account menu', 'Menú de cuenta')}
            className="rounded-full"
          >
            <Avatar size="md" initials={initials} color="blue" />
          </DropdownTrigger>
          <DropdownPopover aria-label={tx(locale, 'Account', 'Cuenta')} placement="bottom end" className="w-64">
            <div className="flex items-center gap-2.5 p-2">
              <Avatar size="md" initials={initials} color="blue" />
              <div className="min-w-0">
                <p className="text-caption-1-medium text-text-secondary">{tx(locale, 'Signed in as', 'Sesión iniciada como')}</p>
                <p className="truncate text-body-medium text-text-primary" dir="ltr">{email}</p>
              </div>
            </div>
            <DropdownDivider />
            <Link href="/app/profile" className={cx(MENU_ITEM, MENU_ITEM_INTERACTIVE, 'text-body-medium')}>
              <RiUserLine className="size-[18px] text-foreground-icon-secondary" aria-hidden />
              {tx(locale, 'Your profile', 'Tu perfil')}
            </Link>
            <div className="flex items-center justify-between gap-2 p-2 sm:hidden">
              <span className="text-body-medium text-text-primary">{tx(locale, 'Theme', 'Tema')}</span>
              <ThemeToggle appearance="segmented" size="small" />
            </div>
            <DropdownDivider />
            <form action={signOutAction}>
              <button type="submit" className={cx(MENU_ITEM, MENU_ITEM_INTERACTIVE, 'text-body-medium')}>
                <RiLogoutBoxRLine className="size-[18px] text-foreground-icon-secondary" aria-hidden />
                {tx(locale, 'Sign out', 'Cerrar sesión')}
              </button>
            </form>
          </DropdownPopover>
        </Dropdown>
      </div>
    </header>
  );
}
