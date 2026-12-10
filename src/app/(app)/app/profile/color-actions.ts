'use server';

import { revalidatePath } from 'next/cache';
import { ensureProfileAndClient } from '@/lib/auth';
import { MEMBER_COLOR_COUNT } from '@/lib/member-colors';

export async function updateMemberColorAction(colorIndex: number): Promise<{ ok: boolean }> {
  if (!Number.isInteger(colorIndex) || colorIndex < 0 || colorIndex >= MEMBER_COLOR_COUNT) {
    return { ok: false };
  }

  const { user, supabase } = await ensureProfileAndClient();
  const { error } = await supabase.from('profiles').update({ color_index: colorIndex }).eq('id', user.id);
  if (error) {
    console.error('[profile] could not save color', error.message);
    return { ok: false };
  }

  // Every page that shows people uses this color.
  revalidatePath('/app', 'layout');
  return { ok: true };
}
