import { cx } from '@/utils/cx';
import { Card } from '@/components/ui/surface';

/** A placeholder block that pulses while a page's data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-lg bg-background-tertiary-default dark:bg-background-secondary-default', className)} />;
}

// On the page ground (outside cards) dark mode needs a lighter surface to show.
const onPage = 'dark:bg-background-primary-default';

function HeaderSkeleton({ withAction = false }: { withAction?: boolean }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className={cx('h-4 w-24', onPage)} />
        <Skeleton className={cx('h-8 w-56', onPage)} />
      </div>
      {withAction ? <Skeleton className={cx('h-9 w-32 rounded-xl', onPage)} /> : null}
    </div>
  );
}

function LoadingRegion({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={cx('flex flex-col gap-6', className)}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

/** Grid of cards, used for the groups list. */
export function CardGridSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <LoadingRegion className="gap-8">
      <HeaderSkeleton withAction />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: cards }, (_, index) => (
          <Card key={index} className="flex flex-col gap-4">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
            </div>
            <Skeleton className="h-4 w-24" />
          </Card>
        ))}
      </div>
    </LoadingRegion>
  );
}

/** Header, a wide summary card and a two-column body, used for a group. */
export function GroupSkeleton() {
  return (
    <LoadingRegion>
      <HeaderSkeleton withAction />
      <Card className="flex flex-col gap-4">
        <Skeleton className="h-6 w-48" />
        <div className="grid gap-3 lg:grid-cols-2">
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ListCardSkeleton rows={5} />
        <ListCardSkeleton rows={3} />
      </div>
    </LoadingRegion>
  );
}

function ListCardSkeleton({ rows }: { rows: number }) {
  return (
    <Card className="flex flex-col gap-3">
      <Skeleton className="mb-2 h-6 w-40" />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </Card>
  );
}

/** Header plus stacked cards, used for friends, profile and forms. */
export function StackSkeleton({ cards = 2, rows = 3 }: { cards?: number; rows?: number }) {
  return (
    <LoadingRegion className="mx-auto w-full max-w-4xl">
      <HeaderSkeleton />
      {Array.from({ length: cards }, (_, index) => (
        <ListCardSkeleton key={index} rows={rows} />
      ))}
    </LoadingRegion>
  );
}

/** Header plus one form card, used for create/edit pages. */
export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <LoadingRegion className="mx-auto w-full max-w-2xl">
      <HeaderSkeleton />
      <Card className="flex flex-col gap-5">
        {Array.from({ length: fields }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-9 w-36 self-end rounded-xl" />
      </Card>
    </LoadingRegion>
  );
}
