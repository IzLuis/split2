import { describe, expect, it } from 'vitest';
import { MEMBER_COLOR_COUNT, memberColorClasses, resolveMemberColorIndex } from './member-colors';

describe('member colors', () => {
  it('uses the stored slot when it is valid', () => {
    expect(resolveMemberColorIndex('user-a', 7)).toBe(7);
  });

  it('falls back to a stable hash for missing or invalid slots', () => {
    const fallback = resolveMemberColorIndex('user-a');
    expect(fallback).toBeGreaterThanOrEqual(0);
    expect(fallback).toBeLessThan(MEMBER_COLOR_COUNT);
    expect(resolveMemberColorIndex('user-a', null)).toBe(fallback);
    expect(resolveMemberColorIndex('user-a', 42)).toBe(fallback);
    expect(resolveMemberColorIndex('user-a', -1)).toBe(fallback);
  });

  it('wraps any index onto the palette', () => {
    expect(memberColorClasses(12)).toBe(memberColorClasses(2));
    expect(memberColorClasses(-1)).toBe(memberColorClasses(MEMBER_COLOR_COUNT - 1));
  });
});
