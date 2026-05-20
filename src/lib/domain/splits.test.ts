import { describe, expect, it } from 'vitest';
import { computeShares } from './splits';

describe('computeShares', () => {
  it('computes equal split with cent remainder', () => {
    const result = computeShares('equal', 100, [
      { userId: 'u1' },
      { userId: 'u2' },
      { userId: 'u3' },
    ]);

    expect(result.error).toBeNull();
    expect(result.shares.map((share) => share.shareAmountCents)).toEqual([34, 33, 33]);
  });

  it('validates custom split totals', () => {
    const result = computeShares('custom', 1000, [
      { userId: 'u1', amount: 600 },
      { userId: 'u2', amount: 300 },
    ]);

    expect(result.error).toBe('Custom amounts must add up to the total amount.');
  });

  it('computes percentage split', () => {
    const result = computeShares('percentage', 1000, [
      { userId: 'u1', percentage: 60 },
      { userId: 'u2', percentage: 40 },
    ]);

    expect(result.error).toBeNull();
    expect(result.shares.map((share) => share.shareAmountCents)).toEqual([600, 400]);
  });

  it('handles percentage splits slightly exceeding 100% within tolerance on large transactions', () => {
    // 50.00025% each = 100.0005% (exceeds 100 by 0.0005, which is < 0.001 tolerance)
    const result = computeShares('percentage', 1000000, [
      { userId: 'u1', percentage: 50.00025 },
      { userId: 'u2', percentage: 50.00025 },
    ]);

    expect(result.error).toBeNull();
    const shares = result.shares.map((s) => s.shareAmountCents);
    expect(shares).toEqual([500000, 500000]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(1000000);
  });

  it('handles percentage splits slightly below 100% within tolerance on large transactions', () => {
    // 49.99975% each = 99.9995% (below 100 by 0.0005, which is < 0.001 tolerance)
    const result = computeShares('percentage', 1000000, [
      { userId: 'u1', percentage: 49.99975 },
      { userId: 'u2', percentage: 49.99975 },
    ]);

    expect(result.error).toBeNull();
    const shares = result.shares.map((s) => s.shareAmountCents);
    expect(shares).toEqual([500000, 500000]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(1000000);
  });
});
