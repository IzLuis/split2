import { getRequestLocale } from '@/lib/i18n/server';
import { LoginClient } from './login-client';

export default async function LoginPage() {
  // Resolved on the server so the first render already matches the visitor's language.
  const locale = await getRequestLocale();
  return <LoginClient locale={locale} />;
}
