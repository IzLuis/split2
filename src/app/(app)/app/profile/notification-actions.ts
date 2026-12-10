'use server';

import { revalidatePath } from 'next/cache';
import { ensureProfileAndClient } from '@/lib/auth';
import { resolveLocale, type Locale } from '@/lib/i18n/shared';

export type NotificationSettingsState = {
  error: string | null;
  success: string | null;
  timestamp: number;
  values: {
    emailNotifications: boolean;
    preferredLocale: Locale;
  };
};

export async function updateNotificationSettingsAction(
  _prevState: NotificationSettingsState,
  formData: FormData,
): Promise<NotificationSettingsState> {
  const values = {
    emailNotifications: formData.get('emailNotifications') === 'on',
    preferredLocale: resolveLocale(String(formData.get('preferredLocale') ?? '')),
  };

  const { user, supabase } = await ensureProfileAndClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      email_notifications: values.emailNotifications,
      preferred_locale: values.preferredLocale,
    })
    .eq('id', user.id);

  if (error) {
    return {
      error: `Could not save email settings: ${error.message}`,
      success: null,
      timestamp: Date.now(),
      values,
    };
  }

  revalidatePath('/app/profile');
  return { error: null, success: 'Email settings saved.', timestamp: Date.now(), values };
}
