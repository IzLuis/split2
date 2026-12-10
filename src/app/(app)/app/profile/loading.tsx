import { StackSkeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return <StackSkeleton cards={3} rows={2} />;
}
