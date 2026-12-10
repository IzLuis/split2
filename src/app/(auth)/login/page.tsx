'use client';

import { useActionState, useState } from 'react';
import {
  RiBillLine,
  RiExchangeDollarLine,
  RiLockLine,
  RiMailLine,
  RiScan2Line,
  RiUserLine,
} from '@remixicon/react';
import { submitAuthAction, type AuthFormState } from './actions';
import { FormSubmit } from '@/components/form-submit';
import { Input } from '@/components/base/input/input';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { Alert } from '@/components/ui/surface';
import { useUiLocale } from '@/lib/i18n/client';
import { tx, translateMessage } from '@/lib/i18n/shared';

// Dark mode: the input fill token equals the card surface, so recess fields onto the secondary token.
const recessedField = 'dark:bg-background-secondary-default';

const initialState: AuthFormState = {
  error: null,
};

export default function LoginPage() {
  const locale = useUiLocale();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [state, action] = useActionState(submitAuthAction, initialState);
  const title = mode === 'sign-in'
    ? tx(locale, 'Welcome back', 'Qué bueno verte de nuevo')
    : tx(locale, 'Create your account', 'Crea tu cuenta');

  const features = [
    {
      icon: RiBillLine,
      title: tx(locale, 'Split any way', 'Divide como quieras'),
      body: tx(locale, 'Equal, custom amounts, percentages or item by item.', 'En partes iguales, montos, porcentajes o por artículo.'),
    },
    {
      icon: RiScan2Line,
      title: tx(locale, 'Scan receipts', 'Escanea tickets'),
      body: tx(locale, 'Turn a receipt photo into an itemized expense.', 'Convierte la foto de un ticket en un gasto itemizado.'),
    },
    {
      icon: RiExchangeDollarLine,
      title: tx(locale, 'Settle up simply', 'Salda cuentas fácil'),
      body: tx(locale, 'Debt simplification keeps transfers to a minimum.', 'La simplificación de deudas reduce las transferencias.'),
    },
  ];

  return (
    <main className="app-shell-bg flex min-h-screen flex-col">
      <div className="flex items-center justify-between px-4 py-4 sm:px-8">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-2lg bg-button-primary text-caption-1-bold text-text-white shadow-xs">
            S2
          </span>
          <span className="text-headline-semibold text-text-primary">Split2</span>
        </div>
        <ThemeToggle appearance="segmented" size="small" />
      </div>

      <div className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-4 pb-12 sm:px-8 lg:grid-cols-[1.1fr_1fr]">
        <section className="hidden lg:block">
          <h2 className="text-display-3-semibold text-text-primary">
            {tx(locale, 'Shared expenses, without the awkward math.', 'Gastos compartidos, sin cuentas incómodas.')}
          </h2>
          <p className="mt-4 max-w-md text-headline-regular text-text-secondary">
            {tx(locale, 'Split expenses with your people and keep balances clear.', 'Divide gastos con tu gente y mantén los balances claros.')}
          </p>
          <ul className="mt-8 flex flex-col gap-4">
            {features.map((feature) => (
              <li key={feature.title} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border-button-default bg-background-primary-default shadow-xs">
                  <feature.icon className="size-5 text-foreground-icon-primary" aria-hidden />
                </span>
                <div>
                  <p className="text-body-semibold text-text-primary">{feature.title}</p>
                  <p className="text-body-regular text-text-secondary">{feature.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-xs sm:p-8">
          <h1 className="text-title-1-semibold text-text-primary">{title}</h1>
          <p className="mt-1 text-body-regular text-text-secondary">
            {tx(locale, 'Split expenses with your people and keep balances clear.', 'Divide gastos con tu gente y mantén los balances claros.')}
          </p>

          <SegmentedControl
            aria-label={tx(locale, 'Account mode', 'Modo de cuenta')}
            selectedKeys={[mode]}
            onSelectionChange={(keys) => {
              const next = [...keys][0];
              if (next === 'sign-in' || next === 'sign-up') setMode(next);
            }}
            className="mt-6 flex w-full"
          >
            <SegmentedControlItem id="sign-in" className="flex-1">
              {tx(locale, 'Sign in', 'Iniciar sesión')}
            </SegmentedControlItem>
            <SegmentedControlItem id="sign-up" className="flex-1">
              {tx(locale, 'Sign up', 'Crear cuenta')}
            </SegmentedControlItem>
          </SegmentedControl>

          <form action={action} className="mt-6 flex flex-col gap-4">
            <input type="hidden" name="mode" value={mode} />

            {mode === 'sign-up' ? (
              <Input
                name="fullName"
                label={tx(locale, 'Full name', 'Nombre completo')}
                placeholder={tx(locale, 'Alex', 'Alex')}
                leadingIcon={RiUserLine}
              fieldClassName={recessedField}
                autoComplete="name"
              />
            ) : null}

            <Input
              isRequired
              name="email"
              type="email"
              label={tx(locale, 'Email', 'Correo')}
              placeholder="you@example.com"
              leadingIcon={RiMailLine}
              fieldClassName={recessedField}
              autoComplete="email"
            />

            <Input
              isRequired
              name="password"
              type="password"
              label={tx(locale, 'Password', 'Contraseña')}
              placeholder={tx(locale, 'Minimum 6 characters', 'Mínimo 6 caracteres')}
              leadingIcon={RiLockLine}
              fieldClassName={recessedField}
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            />

            {state.error ? <Alert tone="error">{translateMessage(state.error, locale)}</Alert> : null}

            <FormSubmit
              fullWidth
              pendingText={mode === 'sign-in'
                ? tx(locale, 'Signing in...', 'Iniciando sesión...')
                : tx(locale, 'Creating account...', 'Creando cuenta...')}
            >
              {mode === 'sign-in'
                ? tx(locale, 'Sign in', 'Iniciar sesión')
                : tx(locale, 'Create account', 'Crear cuenta')}
            </FormSubmit>
          </form>

          <div className="mt-6 flex flex-col gap-2 border-t border-separator-border pt-4 text-caption-1-regular text-text-tertiary">
            <p>
              {tx(locale, 'By continuing, you agree this is your personal app instance.', 'Al continuar, aceptas que esta es tu instancia personal de la app.')}
            </p>
            <p>
              {tx(
                locale,
                'If sign up requires confirmation email in your Supabase project settings, confirm first and then sign in.',
                'Si el registro requiere confirmación por email en Supabase, confirma primero y luego inicia sesión.',
              )}
            </p>
            <a
              href="https://supabase.com/docs/guides/auth"
              target="_blank"
              rel="noreferrer"
              className="w-fit text-text-secondary underline underline-offset-2 hover:text-text-primary"
            >
              {tx(locale, 'Supabase auth docs', 'Documentación de auth de Supabase')}
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
