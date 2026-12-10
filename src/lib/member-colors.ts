import type { SupabaseClient } from '@supabase/supabase-js';

export const MEMBER_COLOR_COUNT = 10;

/*
 * Literal class names per slot, so Tailwind sees every one of them.
 * Tokens live in src/app/globals.css (--color-member-N, -soft, -ink).
 */
const MEMBER_CLASSES = [
  { solid: 'bg-member-0', soft: 'bg-member-0-soft', ink: 'text-member-0-ink', fill: 'fill-member-0', border: 'border-member-0', ring: 'data-[selected]:ring-member-0' },
  { solid: 'bg-member-1', soft: 'bg-member-1-soft', ink: 'text-member-1-ink', fill: 'fill-member-1', border: 'border-member-1', ring: 'data-[selected]:ring-member-1' },
  { solid: 'bg-member-2', soft: 'bg-member-2-soft', ink: 'text-member-2-ink', fill: 'fill-member-2', border: 'border-member-2', ring: 'data-[selected]:ring-member-2' },
  { solid: 'bg-member-3', soft: 'bg-member-3-soft', ink: 'text-member-3-ink', fill: 'fill-member-3', border: 'border-member-3', ring: 'data-[selected]:ring-member-3' },
  { solid: 'bg-member-4', soft: 'bg-member-4-soft', ink: 'text-member-4-ink', fill: 'fill-member-4', border: 'border-member-4', ring: 'data-[selected]:ring-member-4' },
  { solid: 'bg-member-5', soft: 'bg-member-5-soft', ink: 'text-member-5-ink', fill: 'fill-member-5', border: 'border-member-5', ring: 'data-[selected]:ring-member-5' },
  { solid: 'bg-member-6', soft: 'bg-member-6-soft', ink: 'text-member-6-ink', fill: 'fill-member-6', border: 'border-member-6', ring: 'data-[selected]:ring-member-6' },
  { solid: 'bg-member-7', soft: 'bg-member-7-soft', ink: 'text-member-7-ink', fill: 'fill-member-7', border: 'border-member-7', ring: 'data-[selected]:ring-member-7' },
  { solid: 'bg-member-8', soft: 'bg-member-8-soft', ink: 'text-member-8-ink', fill: 'fill-member-8', border: 'border-member-8', ring: 'data-[selected]:ring-member-8' },
  { solid: 'bg-member-9', soft: 'bg-member-9-soft', ink: 'text-member-9-ink', fill: 'fill-member-9', border: 'border-member-9', ring: 'data-[selected]:ring-member-9' },
] as const;

export type MemberColorClasses = (typeof MEMBER_CLASSES)[number];

/** Stable fallback when no color is stored yet (before migration 032). */
function hashIndex(userId: string) {
  let hash = 0;
  for (let index = 0; index < userId.length; index += 1) {
    hash = (hash * 31 + userId.charCodeAt(index)) >>> 0;
  }
  return hash % MEMBER_COLOR_COUNT;
}

export function resolveMemberColorIndex(userId: string, stored?: number | null) {
  if (typeof stored === 'number' && Number.isInteger(stored) && stored >= 0 && stored < MEMBER_COLOR_COUNT) {
    return stored;
  }
  return hashIndex(userId);
}

export function memberColorClasses(colorIndex: number): MemberColorClasses {
  return MEMBER_CLASSES[((colorIndex % MEMBER_COLOR_COUNT) + MEMBER_COLOR_COUNT) % MEMBER_COLOR_COUNT];
}

/** Loads stored colors for these people; missing column or rows fall back to a hash. */
export async function loadMemberColorIndexes(supabase: SupabaseClient, userIds: string[]) {
  const ids = [...new Set(userIds)].filter(Boolean);
  const result = new Map<string, number>();
  if (ids.length > 0) {
    const { data, error } = await supabase.from('profiles').select('id, color_index').in('id', ids);
    if (!error) {
      for (const row of data ?? []) {
        result.set(String(row.id), resolveMemberColorIndex(String(row.id), row.color_index as number | null));
      }
    }
  }
  for (const id of ids) {
    if (!result.has(id)) result.set(id, resolveMemberColorIndex(id));
  }
  return result;
}
