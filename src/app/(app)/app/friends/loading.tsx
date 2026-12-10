import { StackSkeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return <StackSkeleton cards={2} rows={3} />;
}
