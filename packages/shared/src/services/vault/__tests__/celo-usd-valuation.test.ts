import { describe, expect, it } from 'vitest';
import {
  baseUnitsToTokenAmount,
  buildCeloUsdPerTokenResolver,
  canonicalCeloTokenSymbol,
} from '../celo-usd-valuation';
import { CELO_TOKEN_ADDRESSES } from '../../../config/celo-tokens';
import type { LiveRateProvider } from '../../fx-netting/rate-adapter';

const NOW = new Date('2026-07-14T12:00:00Z');

function provider(date = '2026-07-14'): LiveRateProvider {
  return {
    date,
    sourceNote: 'test rate provider',
    hasRate: (code) => ['KES', 'COP', 'PHP', 'BRL', 'EUR'].includes(code.toUpperCase()),
    midRate: (base, quote) => {
      if (base === 'USD' && quote === 'KES') return 129;
      if (base === 'USD' && quote === 'EUR') return 0.9;
      if (base === 'USD' && quote === 'BRL') return 5.4;
      return 1;
    },
  };
}

describe('buildCeloUsdPerTokenResolver', () => {
  it('values USD-pegged funding at the existing 1:1 permission convention', async () => {
    const resolve = await buildCeloUsdPerTokenResolver({ provider: provider(), now: NOW });
    expect(resolve('cUSD', undefined, 42220)).toBe(1);
    expect(resolve('USDC', undefined, 42161)).toBe(1);
    expect(resolve('USDm', undefined, 42220)).toBe(1);
  });

  it('values local Mento stables from the fresh FX table', async () => {
    const resolve = await buildCeloUsdPerTokenResolver({ provider: provider(), now: NOW });
    expect(resolve('KESm', undefined, 42220)).toBeCloseTo(1 / 129);
    expect(resolve('cEUR', undefined, 42220)).toBeCloseTo(1 / 0.9);
    expect(resolve('EURm', undefined, 42220)).toBeCloseTo(1 / 0.9);
    expect(resolve('eurm', undefined, 42220)).toBeCloseTo(1 / 0.9);
    expect(resolve('BRLm', undefined, 42220)).toBeCloseTo(1 / 5.4);
  });

  it('canonicalizes by token address when the symbol is missing or non-canonical', async () => {
    const kesAddress = CELO_TOKEN_ADDRESSES.KESm.address;
    expect(canonicalCeloTokenSymbol(undefined, kesAddress)).toBe('KESm');
    const resolve = await buildCeloUsdPerTokenResolver({ provider: provider(), now: NOW });
    expect(resolve(undefined, kesAddress, 42220)).toBeCloseTo(1 / 129);
  });

  it('does not let a stable symbol label misprice a mismatched Celo contract address', async () => {
    const resolve = await buildCeloUsdPerTokenResolver({ provider: provider(), now: NOW });
    expect(resolve('cUSD', CELO_TOKEN_ADDRESSES.KESm.address, 42220)).toBeCloseTo(1 / 129);
    expect(resolve('cUSD', '0x000000000000000000000000000000000000dEaD', 42220)).toBeNull();
  });

  it('fails closed for stale rates, missing coverage, and unpriced assets', async () => {
    const stale = await buildCeloUsdPerTokenResolver({ provider: provider('2026-07-01'), now: NOW });
    expect(stale('KESm', undefined, 42220)).toBeNull();
    expect(stale('cUSD', undefined, 42220)).toBe(1);

    const fresh = await buildCeloUsdPerTokenResolver({ provider: provider(), now: NOW });
    expect(fresh('CELO', undefined, 42220)).toBeNull();
    expect(fresh('UNKNOWN', undefined, 42220)).toBeNull();
  });
});

describe('baseUnitsToTokenAmount', () => {
  it('converts integer base units without floating-point exponent hacks', () => {
    expect(baseUnitsToTokenAmount('10000000000000000000', 18)).toBe(10);
    expect(baseUnitsToTokenAmount('1234567', 6)).toBeCloseTo(1.234567);
  });

  it('returns null for missing, malformed, zero, or negative amounts', () => {
    for (const amount of [undefined, '', '0', '-1', 'not-a-number']) {
      expect(baseUnitsToTokenAmount(amount, 18)).toBeNull();
    }
  });
});
