'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@/components/base/toast/toast';
import { translateMessage, resolveLocale, type Locale } from '@/lib/i18n/shared';



export function useActionToast(state: {
  success: boolean;
  message: string;
  timestamp: number;
  redirectTo?: string;
}, options?: {
  refreshOnRedirect?: boolean;
  redirectMode?: 'push' | 'replace';
}) {
  const router = useRouter();
  const handledTimestampRef = useRef<number>(0);
  const refreshOnRedirect = options?.refreshOnRedirect ?? false;
  const redirectMode = options?.redirectMode ?? 'push';

  useEffect(() => {
    if (!state.message || state.timestamp <= 0) {
      return;
    }

    if (handledTimestampRef.current === state.timestamp) {
      return;
    }
    handledTimestampRef.current = state.timestamp;
    const locale = resolveLocale(document?.documentElement?.lang);
    const translatedMessage = translateMessage(state.message, locale);

    if (state.success) {
      toast.success(translatedMessage);
      if (state.redirectTo) {
        if (redirectMode === 'replace') {
          router.replace(state.redirectTo);
        } else {
          router.push(state.redirectTo);
        }
        if (refreshOnRedirect) {
          router.refresh();
        }
      }
      return;
    }

    toast.error(translatedMessage);
  }, [redirectMode, refreshOnRedirect, router, state.message, state.redirectTo, state.success, state.timestamp]);
}
