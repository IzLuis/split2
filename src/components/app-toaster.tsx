'use client';

import { Toaster } from '@/components/base/toast/toast';

export function AppToaster() {
  return <Toaster position="top-center" duration={2600} limit={3} />;
}
