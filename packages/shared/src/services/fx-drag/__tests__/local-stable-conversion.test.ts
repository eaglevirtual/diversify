import { describe, expect, it } from 'vitest';
import {
  amountInBaseUnitsForUsdCap,
  getLocalStableConversion,
  isFreshFxRateDate,
} from '../local-stable-conversion';
import type { LiveRateProvider } from '../../fx-netting/rate-adapter';

const NOW = new Date('2026-07-14T12:00:00Z');

function provider(localPerUsd: number, date = '2026-07-14'): LiveRateProvider {
  return {
    date,
    sourceNote: 'test rate provider',
    hasRate: (code) => code.toUpperCase() === 'KES',
    midRate: (base, quote) => {
      if (base === 'USD' && quote === 'KES') return localPerUsd;
      if (base === 'KES' && quote === 'USD') return 1 / localPerUsd;
      return 1;
    },
  };
}

describe('getLocalStableConversion', () => {
  it('returns a dated reciprocal conversion for a covered currency', async () => {
    const conversion = await getLocalStableConversion({
      currency: 'kes',
      provider: provider(129),
      now: NOW,
    });
    expect(conversion).toEqual({
      currency: 'KES',
      localPerUsd: 129,
      usdPerToken: 1 / 129,
      rateDate: '2026-07-14',
      sourceNote: 'test rate provider',
    });
  });

  it('fails closed for missing, invalid, or stale rates', async () => {
    expect(await getLocalStableConversion({ currency: 'GHS', provider: provider(129), now: NOW })).toBeNull();
    expect(await getLocalStableConversion({ currency: 'KES', provider: provider(0), now: NOW })).toBeNull();
    expect(await getLocalStableConversion({ currency: 'KES', provider: provider(129, '2026-07-01'), now: NOW })).toBeNull();
    expect(await getLocalStableConversion({ currency: 'USD', provider: provider(129), now: NOW })).toBeNull();
  });

  it('rate freshness accepts daily-date skew but rejects old snapshots', () => {
    expect(isFreshFxRateDate('2026-07-14', NOW)).toBe(true);
    expect(isFreshFxRateDate('2026-07-11', NOW)).toBe(true);
    expect(isFreshFxRateDate('2026-07-09', NOW)).toBe(false);
    expect(isFreshFxRateDate(null, NOW)).toBe(false);
  });
});

describe('amountInBaseUnitsForUsdCap', () => {
  it('converts USD caps into local-token base units at 18 decimals', () => {
    expect(amountInBaseUnitsForUsdCap({ usdCap: 100, localPerUsd: 129, decimals: 18 }))
      .toBe('12900000000000000000000');
  });

  it('floors rather than rounding authority upward', () => {
    const amount = amountInBaseUnitsForUsdCap({ usdCap: 0.01, localPerUsd: 129.333333, decimals: 18 });
    expect(amount).toBe('1293333000000000000');
    expect(amountInBaseUnitsForUsdCap({ usdCap: 0.000001, localPerUsd: 0.4, decimals: 2 })).toBeNull();
  });

  it('supports tokens with fewer than six decimals by flooring base units', () => {
    expect(amountInBaseUnitsForUsdCap({ usdCap: 1, localPerUsd: 1.234567, decimals: 2 })).toBe('123');
  });

  it('rejects invalid conversion inputs', () => {
    for (const args of [
      { usdCap: 0, localPerUsd: 129, decimals: 18 },
      { usdCap: 100, localPerUsd: 0, decimals: 18 },
      { usdCap: 100, localPerUsd: 129, decimals: -1 },
      { usdCap: Number.NaN, localPerUsd: 129, decimals: 18 },
    ]) {
      expect(amountInBaseUnitsForUsdCap(args)).toBeNull();
    }
  });
});
