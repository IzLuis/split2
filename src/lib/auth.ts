import { cache } from 'react';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getRequestLocale } from '@/lib/i18n/server';

async function getCurrentUserAndClient() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { user, supabase };
}

export async function getCurrentUserOrRedirect() {
  const { user, supabase } = await getCurrentUserAndClient();

  if (!user) {
    redirect('/login');
  }

  return { user, supabase };
}

export async function getCurrentUser() {
  return getCurrentUserAndClient();
}

export async function ensureProfile() {
  const { user } = await ensureProfileAndClient();
  return user;
}

/**
 * Signed-in user plus their Supabase client, making sure a profile row exists.
 * Cached per request, so the layout and the page share one round of queries.
 */
export const ensureProfileAndClient = cache(async () => {
  const { user, supabase } = await getCurrentUserOrRedirect();

  let admin: ReturnType<typeof createSupabaseAdminClient> | null = null;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    // Service-role key missing: the best-effort updates below are skipped.
  }

  // Accepting pending invites runs alongside the profile read instead of after it.
  const acceptPendingInvites = admin
    ? admin
      .from('group_members')
      .update({ accepted_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .is('accepted_at', null)
      .then(() => undefined, () => undefined)
    : Promise.resolve();

  const [{ data: existing, error: existingError }] = await Promise.all([
    supabase.from('profiles').select('id, email').eq('id', user.id).maybeSingle(),
    acceptPendingInvites,
  ]);

  if (existingError) {
    throw new Error(`Could not read profile: ${existingError.message}`);
  }

  if (!existing) {
    const { error: insertError } = await supabase.from('profiles').insert({
      id: user.id,
      email: user.email,
      full_name: user.user_metadata?.full_name ?? null,
    });

    if (insertError) {
      throw new Error(
        `Could not create profile: ${insertError.message}. Apply the profiles INSERT policy migration.`,
      );
    }
  } else if (user.email && existing.email !== user.email) {
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        email: user.email,
      })
      .eq('id', user.id);

    if (updateError) {
      throw new Error(`Could not update profile: ${updateError.message}`);
    }
  }

  if (admin) {
    // Remember the browser language once, so emails to this person use it.
    // Runs after the response; nothing on screen depends on it.
    const locale = await getRequestLocale();
    const adminClient = admin;
    after(async () => {
      await adminClient
        .from('profiles')
        .update({ preferred_locale: locale })
        .eq('id', user.id)
        .is('preferred_locale', null);
    });
  }

  return { user, supabase };
});
