/**
 * Manual cycle-protection preview tests.
 *
 * The preview is the user-facing one-tap boundary: it must carry the exact
 * quote-sized input to Exchange when executable, and fail closed with a coarse
 * blocker when the market, route, quote, FX rate, or wallet balance cannot be
 * verified. These tests are hermetic; no Mongo, RPC, or Mento network calls.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@diversifi/shared/src/config/celo-tokens', () => ({
  CELO_TOKEN_ADDRESS_BY_SYMBOL: {
    cUSD: '0xCUSD',
    KESm: '0xKESM',
    COPm: '0xCOPM',
    PHPm: '0xPHPM',
    cREAL: '0xCREAL',
  },
  CELO_TOKEN_ADDRESSES: {
    cUSD: { address: '0xCUSD', decimals: 18, stablecoin: true },
    KESm: { address: '0xKESM', decimals: 18, stablecoin: true },
    COPm: { address: '0xCOPM', decimals: 18, stablecoin: true },
    PHPm: { address: '0xPHPM', decimals: 18, stablecoin: true },
    cREAL: { address: '0xCREAL', decimals: 18, stablecoin: true },
  },
}));

const mockSizeMentoInputForOutputCap = vi.hoisted(() => vi.fn());
vi.mock('@diversifi/shared/src/services/swap/mento-sdk.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@diversifi/shared/src/services/swap/mento-sdk.service')>();
  return {
    ...actual,
    sizeMentoInputForOutputCap: mockSizeMentoInputForOutputCap,
  };
});

import { buildCycleProtectionPreview } from '../cycle-protection-preview';

const NOW = new Date('2026-07-14T12:00:00Z');
const USER = '0x1111111111111111111111111111111111111111';
const KES_CONVERSION = {
  currency: 'KES',
  localPerUsd: 100,
  usdPerToken: 0.01,
  rateDate: '2026-07-14',
  sourceNote: 'test FX rate',
};
const CYCLE = {
  _id: 'cycle123456789012345678',
  localCurrency: 'KES',
  targetCurrency: 'USD',
  paymentDate: '2026-07-20',
  targetAmountUsd: 100,
  maxProtectionAmountUsd: null,
};

function kesUnits(amount: number | bigint): string {
  return (BigInt(amount) * 10n ** 18n).toString();
}

function quoteResult(args: {
  maxAmountIn: bigint;
  targetAmountOut: bigint;
  inputDivisor?: bigint;
  sizingConstraint?: 'target-output' | 'input-authority';
}) {
  const sizingConstraint = args.sizingConstraint ?? 'target-output';
  const amountIn = sizingConstraint === 'target-output'
    ? args.maxAmountIn / (args.inputDivisor ?? 2n)
    : args.maxAmountIn;
  return {
    amountIn,
    maxAmountIn: args.maxAmountIn,
    targetAmountOut: args.targetAmountOut,
    expectedAmountOut: sizingConstraint === 'target-output' ? args.targetAmountOut : args.targetAmountOut / 2n,
    expectedAmountOutAtMaxInput: sizingConstraint === 'target-output' ? args.targetAmountOut + 1n : args.targetAmountOut / 2n,
    targetOutputReachable: sizingConstraint === 'target-output',
    sizingConstraint,
    hops: 1,
    poolTypes: ['Virtual'],
    poolAddresses: ['0xVIRTUALPOOL'],
    costPercent: 1,
  };
}

function deps(balance: string) {
  return {
    now: NOW,
    conversionFor: vi.fn(async () => KES_CONVERSION),
    readBalance: vi.fn(async () => balance),
  };
}

beforeEach(() => {
  mockSizeMentoInputForOutputCap.mockReset();
  mockSizeMentoInputForOutputCap.mockImplementation(async (args: {
    maxAmountIn: bigint;
    targetAmountOut: bigint;
  }) => quoteResult(args));
});

describe('buildCycleProtectionPreview', () => {
  it('carries the exact target-output-sized input into the Exchange prefill', async () => {
    const injected = deps(kesUnits(10_000));
    const preview = await buildCycleProtectionPreview(CYCLE, USER, injected);

    expect(preview.status).toBe('ready');
    expect(preview.input).toMatchObject({
      token: 'KESm',
      exchangeToken: 'KESm',
      address: '0xKESM',
      amountIn: kesUnits(5_000),
      maxAmountIn: kesUnits(10_000),
      amountInInput: '5000',
      amountInDisplay: '5000',
    });
    expect(preview.output).toMatchObject({
      token: 'USDm',
      sizingConstraint: 'target-output',
      targetOutputReachable: true,
    });
    expect(preview.route).toEqual({
      hops: 1,
      poolTypes: ['Virtual'],
      poolAddresses: ['0xVIRTUALPOOL'],
      costPercent: 1,
    });
    expect(preview.fx).toMatchObject({ localPerUsd: 100, rateDate: '2026-07-14' });
    expect(preview.prefill).toEqual({
      fromToken: 'KESm',
      toToken: 'USDm',
      amount: '5000',
      fromChainId: 42220,
      toChainId: 42220,
      reason: expect.stringContaining('Payment protection for the KES obligation due 2026-07-20'),
    });
    expect(injected.readBalance).toHaveBeenCalledWith({
      userAddress: USER,
      tokenAddress: '0xKESM',
      chainId: 42220,
    });
  });

  it('keeps the authority ceiling binding when the live quote cannot reach the output target', async () => {
    mockSizeMentoInputForOutputCap.mockImplementationOnce(async (args: {
      maxAmountIn: bigint;
      targetAmountOut: bigint;
    }) => quoteResult({ ...args, sizingConstraint: 'input-authority' }));

    const preview = await buildCycleProtectionPreview(CYCLE, USER, deps(kesUnits(10_000)));

    expect(preview.status).toBe('ready');
    expect(preview.output?.sizingConstraint).toBe('input-authority');
    expect(preview.input?.amountIn).toBe(kesUnits(10_000));
    expect(preview.prefill?.amount).toBe('10000');
  });

  it('does not require the full fiat authority ceiling when a favorable quote reaches the target with less input', async () => {
    const preview = await buildCycleProtectionPreview(CYCLE, USER, deps(kesUnits(5_000)));

    expect(preview.status).toBe('ready');
    expect(preview.input?.balance).toBe(kesUnits(5_000));
    expect(preview.prefill?.amount).toBe('5000');
  });

  it('fails closed when the verified balance cannot fund the final quote-sized input', async () => {
    const preview = await buildCycleProtectionPreview(CYCLE, USER, deps(kesUnits(4_999)));

    expect(preview.status).toBe('blocked');
    expect(preview.blocked?.code).toBe('insufficient-balance');
    expect(preview.prefill).toBeUndefined();
  });

  it.each([
    ['market-closed', 'Mento FX market is closed — quotes resume when FX markets reopen.'],
    ['trading-paused', 'Mento trading is currently paused for 0xKESM/0xCUSD'],
    ['route-missing', 'No route found for tokens'],
    ['quote-unavailable', 'RPC quote reverted'],
  ] as const)('blocks %s without an Exchange prefill', async (code, message) => {
    mockSizeMentoInputForOutputCap.mockRejectedValueOnce(new Error(message));

    const preview = await buildCycleProtectionPreview(CYCLE, USER, deps(kesUnits(10_000)));

    expect(preview.status).toBe('blocked');
    expect(preview.blocked?.code).toBe(code);
    expect(preview.prefill).toBeUndefined();
  });

  it('blocks unsupported currencies and stale FX evidence rather than estimating', async () => {
    const unsupported = await buildCycleProtectionPreview(
      { ...CYCLE, localCurrency: 'GHS' },
      USER,
      deps(kesUnits(10_000)),
    );
    expect(unsupported.status).toBe('blocked');
    expect(unsupported.blocked?.code).toBe('unsupported-currency');

    const noRate = await buildCycleProtectionPreview(CYCLE, USER, {
      ...deps(kesUnits(10_000)),
      conversionFor: vi.fn(async () => null),
    });
    expect(noRate.status).toBe('blocked');
    expect(noRate.blocked?.code).toBe('rate-unavailable');
    expect(noRate.prefill).toBeUndefined();
  });
});
