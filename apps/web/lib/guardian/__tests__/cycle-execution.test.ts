/**
 * Phase 5: cycle-execution helpers (pure unit tests).
 *
 * Mocks `PurchaseCycle` + the Celo token registry to exercise the validity
 * gate in `loadCycleForExecution` and the fail-closed execution-plan builder
 * without spinning up a live database. Asserts against the discriminated-union
 * return type (`'ready' | 'unsupported' | 'stale' | 'transient'`) so a
 * transient-Mongo error is clearly distinct from a stale cycle.
 *
 * The `@/models/PurchaseCycle` mock path matches the alias form used by
 * `lib/guardian/cycle-execution.ts` so vitest's Vite resolver maps both
 * source imports AND test mocks to the same module URL.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/models/PurchaseCycle', () => ({
  PurchaseCycle: {
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
  },
}));

// Hermetic token registry: the plan builder must only ever produce pairs
// whose addresses exist here, so the test controls exactly which do.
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

const mockGetLocalStableConversion = vi.hoisted(() => vi.fn());
vi.mock('@diversifi/shared/src/services/fx-drag/local-stable-conversion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@diversifi/shared/src/services/fx-drag/local-stable-conversion')>();
  return {
    ...actual,
    getLocalStableConversion: mockGetLocalStableConversion,
  };
});


const mockSizeMentoInputForOutputCap = vi.hoisted(() => vi.fn());
vi.mock('@diversifi/shared/src/services/swap/mento-sdk.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@diversifi/shared/src/services/swap/mento-sdk.service')>();
  return {
    ...actual,
    sizeMentoInputForOutputCap: mockSizeMentoInputForOutputCap,
  };
});

import { PurchaseCycle } from '@/models/PurchaseCycle';
import {
  CYCLE_AUTO_EXECUTION_WINDOW_DAYS,
  claimCycleExecution,
  deriveCycleExecutionPlan,
  finishCycleExecution,
  loadCycleForExecution,
} from '../cycle-execution';

const CELO = 42220;
const NOW = new Date('2026-07-14T12:00:00Z');
const LOCAL_PER_USD: Record<string, number> = {
  KES: 129,
  COP: 4000,
  PHP: 58,
  BRL: 5.4,
};

function conversionFor(currency: string) {
  const code = currency.toUpperCase();
  const localPerUsd = LOCAL_PER_USD[code];
  if (!localPerUsd) return null;
  return {
    currency: code,
    localPerUsd,
    usdPerToken: 1 / localPerUsd,
    rateDate: '2026-07-14',
    sourceNote: 'test FX rate',
  };
}
const KES_CONVERSION = conversionFor('KES')!;

function baseUnitsForUsd(usd: number, localPerUsd: number): string {
  return (BigInt(Math.floor(usd * localPerUsd * 1_000_000)) * 1_000_000_000_000n).toString();
}

function usdBaseUnits(usd: number): bigint {
  return BigInt(Math.floor(usd * 1_000_000)) * 1_000_000_000_000n;
}

function allocationFor(token: string, usdCoverage: number, localPerUsd: number, chainId = CELO) {
  return {
    token,
    amount: baseUnitsForUsd(usdCoverage, localPerUsd),
    valueUSD: usdCoverage,
    chainId,
  };
}

function daysFromNow(days: number): Date {
  return new Date(NOW.getTime() + days * 86400 * 1000);
}

function buildCycleDoc(overrides: Partial<{
  status: string;
  monitoringEnabled: boolean;
  paymentDate: Date;
  localCurrency: string;
  targetAmountUsd: number;
  maxProtectionAmountUsd?: number;
  userAddress: string;
  cycleProtectionExecutionStatus: string;
}> = {}) {
  return {
    _id: 'cycle1',
    userAddress: '0xUSER',
    localCurrency: 'KES',
    targetCurrency: 'USD',
    paymentDate: daysFromNow(7),
    targetAmountUsd: 5000,
    monitoringEnabled: true,
    status: 'active',
    ...overrides,
  };
}

const KES_VAULT = {
  chainId: CELO,
  allocations: [allocationFor('KESm', 6000, 129)],
};

function quoteSizingResult(args: {
  maxAmountIn: bigint;
  targetAmountOut: bigint;
  amountIn?: bigint;
  expectedAmountOut?: bigint;
  expectedAmountOutAtMaxInput?: bigint;
  sizingConstraint?: 'target-output' | 'input-authority';
}) {
  const targetOutputReachable = args.sizingConstraint !== 'input-authority';
  return {
    amountIn: args.amountIn ?? args.maxAmountIn / 2n,
    maxAmountIn: args.maxAmountIn,
    targetAmountOut: args.targetAmountOut,
    expectedAmountOut: args.expectedAmountOut ?? args.targetAmountOut,
    expectedAmountOutAtMaxInput: args.expectedAmountOutAtMaxInput ?? args.targetAmountOut + 1n,
    targetOutputReachable,
    sizingConstraint: args.sizingConstraint ?? 'target-output',
    hops: 1,
    poolTypes: ['Virtual'],
    poolAddresses: ['0xVIRTUALPOOL'],
    costPercent: 0.3,
  };
}

beforeEach(() => {
  mockGetLocalStableConversion.mockReset();
  mockGetLocalStableConversion.mockImplementation(async ({ currency }: { currency: string }) => conversionFor(currency));
  mockSizeMentoInputForOutputCap.mockReset();
  mockSizeMentoInputForOutputCap.mockImplementation(async (args: {
    maxAmountIn: bigint;
    targetAmountOut: bigint;
  }) => quoteSizingResult(args));
});

function mockFindOne(doc: object | null) {
  vi.mocked(PurchaseCycle.findOne).mockReturnValue({
    lean: vi.fn().mockResolvedValue(doc),
  } as never);
}

describe('deriveCycleExecutionPlan', () => {
  it('returns a KESm→cUSD plan for a supported KES cycle', () => {
    const result = deriveCycleExecutionPlan({
      localCurrency: 'KES',
      targetAmountUsd: 5000,
      conversion: KES_CONVERSION,
      permissionChainId: CELO,
    });
    expect(result).toEqual({
      kind: 'ready',
      plan: {
        chainId: CELO,
        amountUsd: 5000,
        amountIn: baseUnitsForUsd(5000, 129),
        conversion: KES_CONVERSION,
        tokenIn: 'KESm',
        tokenInAddress: '0xKESM',
        tokenOut: 'cUSD',
        tokenOutAddress: '0xCUSD',
      },
    });
  });

  it('a lower payment cap sizes the executable plan and can make partial coverage fundable', () => {
    const result = deriveCycleExecutionPlan({
      localCurrency: 'KES',
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 2000,
      conversion: KES_CONVERSION,
      permissionChainId: CELO,
    });
    expect(result.kind).toBe('ready');
    if (result.kind === 'ready') expect(result.plan.amountUsd).toBe(2000);
  });

  it('rejects a payment cap that exceeds the payment instead of widening authority', () => {
    const result = deriveCycleExecutionPlan({
      localCurrency: 'KES',
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 5000.01,
      conversion: KES_CONVERSION,
      permissionChainId: CELO,
    });
    expect(result.kind).toBe('unsupported');
    if (result.kind === 'unsupported') expect(result.reason).toMatch(/cannot exceed/);
  });

  it('maps every supported local currency to its Mento funding token', () => {
    const cases: Array<[string, string]> = [
      ['KES', 'KESm'],
      ['COP', 'COPm'],
      ['PHP', 'PHPm'],
      ['BRL', 'cREAL'],
    ];
    for (const [currency, tokenIn] of cases) {
      const result = deriveCycleExecutionPlan({
        localCurrency: currency,
        targetAmountUsd: 100,
        conversion: conversionFor(currency),
        permissionChainId: CELO,
      });
      expect(result.kind, `${currency} should be executable`).toBe('ready');
      if (result.kind === 'ready') expect(result.plan.tokenIn).toBe(tokenIn);
    }
  });

  it('normalizes whitespace + case in the local currency', () => {
    const result = deriveCycleExecutionPlan({
      localCurrency: ' kes ',
      targetAmountUsd: 5000,
      conversion: KES_CONVERSION,
      permissionChainId: CELO,
    });
    expect(result.kind).toBe('ready');
  });

  it('is unsupported for non-Celo permissions (fail-closed chain gate)', () => {
    for (const chainId of [42161, 1, null, undefined]) {
      const result = deriveCycleExecutionPlan({
        localCurrency: 'KES',
        targetAmountUsd: 5000,
        conversion: KES_CONVERSION,
        permissionChainId: chainId,
      });
      expect(result.kind, `chainId=${chainId} must not execute`).toBe('unsupported');
    }
  });

  it('is unsupported for currencies without a verified execution rail', () => {
    for (const currency of ['IDR', 'GHS', 'NGN', 'USD', 'EUR', '', null, undefined]) {
      const result = deriveCycleExecutionPlan({
        localCurrency: currency,
        targetAmountUsd: 5000,
        conversion: KES_CONVERSION,
        permissionChainId: CELO,
      });
      expect(result.kind, `${currency} must stay advisory`).toBe('unsupported');
      if (result.kind === 'unsupported') expect(result.reason).toMatch(/advisory-only/);
    }
  });

  it('does not treat the fiat authority ceiling as required funding before live quote sizing', () => {
    // A favorable pool can reach the protected output target with less input
    // than the conservative fiat ceiling. Funding sufficiency is therefore a
    // post-quote check in loadCycleForExecution, not part of plan derivation.
    const result = deriveCycleExecutionPlan({
      localCurrency: 'KES',
      targetAmountUsd: 5000,
      conversion: KES_CONVERSION,
      permissionChainId: CELO,
    });
    expect(result.kind).toBe('ready');
  });

  it('is unsupported without a fresh conversion rate instead of treating token units as dollars', () => {
    const result = deriveCycleExecutionPlan({
      localCurrency: 'KES',
      targetAmountUsd: 5000,
      conversion: null,
      permissionChainId: CELO,
    });
    expect(result.kind).toBe('unsupported');
    if (result.kind === 'unsupported') expect(result.reason).toMatch(/No fresh verifiable KES\/USD rate/);
  });

});

describe('loadCycleForExecution validity gate', () => {
  beforeEach(() => {
    vi.mocked(PurchaseCycle.findOne).mockReset();
  });

  it('returns kind="stale" when the PurchaseCycle is missing', async () => {
    mockFindOne(null);
    const result = await loadCycleForExecution('0xUSER', 'missing', KES_VAULT, NOW);
    expect(result.kind).toBe('stale');
  });

  it('returns kind="stale" when status !== "active"', async () => {
    for (const status of ['payment_due', 'completed', 'cancelled', 'draft']) {
      mockFindOne(buildCycleDoc({ status }));
      const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
      expect(result.kind, `should reject status=${status}`).toBe('stale');
    }
  });

  it('returns kind="stale" when monitoringEnabled is false', async () => {
    mockFindOne(buildCycleDoc({ monitoringEnabled: false }));
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('stale');
  });

  it('returns kind="stale" when the cycle already has an execution attempt', async () => {
    for (const status of ['claimed', 'executed', 'failed']) {
      mockFindOne(buildCycleDoc({ cycleProtectionExecutionStatus: status }));
      const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
      expect(result.kind, `should reject executionStatus=${status}`).toBe('stale');
    }
  });

  it('returns kind="stale" when payment date is in the past', async () => {
    mockFindOne(buildCycleDoc({ paymentDate: daysFromNow(-1) }));
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('stale');
  });

  it('returns kind="stale" when payment date is more than 14 days out', async () => {
    mockFindOne(buildCycleDoc({ paymentDate: daysFromNow(CYCLE_AUTO_EXECUTION_WINDOW_DAYS + 1) }));
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('stale');
  });

  it('returns ready context (cUSD target + verified plan) for a valid KES cycle in window', async () => {
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return; // TS narrowing for the assertions below
    expect(result.context.cycle).toMatchObject({
      localCurrency: 'KES',
      targetCurrency: 'USD',
      targetAmountUsd: 5000,
    });
    expect(result.context.targetToken).toBe('cUSD');
    const authorityInput = BigInt(baseUnitsForUsd(5000, 129));
    const targetOut = usdBaseUnits(5000);
    expect(result.context.executionPlan).toMatchObject({
      chainId: CELO,
      amountUsd: 5000,
      amountIn: (authorityInput / 2n).toString(),
      conversion: KES_CONVERSION,
      tokenIn: 'KESm',
      tokenInAddress: '0xKESM',
      tokenOut: 'cUSD',
      tokenOutAddress: '0xCUSD',
    });
    expect(result.context.executionPlan.executionQuote).toEqual({
      amountIn: (authorityInput / 2n).toString(),
      maxAmountIn: authorityInput.toString(),
      targetAmountOut: targetOut.toString(),
      expectedAmountOut: targetOut.toString(),
      expectedAmountOutAtMaxInput: (targetOut + 1n).toString(),
      targetOutputReachable: true,
      sizingConstraint: 'target-output',
      hops: 1,
      poolTypes: ['Virtual'],
      poolAddresses: ['0xVIRTUALPOOL'],
      costPercent: 0.3,
    });
    expect(mockSizeMentoInputForOutputCap).toHaveBeenCalledWith({
      chainId: CELO,
      tokenIn: '0xKESM',
      tokenOut: '0xCUSD',
      maxAmountIn: authorityInput,
      targetAmountOut: targetOut,
    });
    expect(result.context.daysUntil).toBe(7);
    expect(result.context.reasoning).toMatch(/Auto-protected KES/);
    expect(result.context.reasoning).toMatch(/5,000/);
    expect(result.context.reasoning).toMatch(/129 KES\/USD/);
    expect(result.context.reasoning).toMatch(/2026-07-14 FX snapshot/);
    expect(result.context.reasoning).toMatch(/Route evidence: 1 hop via Virtual pool 0xVIRTUALPOOL, cached route cost 0\.3%/);
  });

  it('carries the capped protection amount separately from the full payment amount', async () => {
    mockFindOne(buildCycleDoc({ maxProtectionAmountUsd: 2000 }));
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    expect(result.context.cycle.targetAmountUsd).toBe(5000);
    expect(result.context.protectionAmountUsd).toBe(2000);
    expect(result.context.executionPlan.amountUsd).toBe(2000);
    expect(result.context.reasoning).toMatch(/\$2,000 of the \$5,000 payment/);
  });

  it('executes when a favorable quote reduces the required input below the fiat authority ceiling', async () => {
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution(
      '0xUSER',
      'cycle1',
      { chainId: CELO, allocations: [allocationFor('KESm', 3000, 129)] },
      NOW,
    );
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    const authorityInput = BigInt(baseUnitsForUsd(5000, 129));
    expect(BigInt(result.context.executionPlan.amountIn)).toBe(authorityInput / 2n);
  });

  it('fails closed after quote sizing when the allocation is missing, malformed, or below the final input', async () => {
    for (const allocations of [
      [],
      [{ token: 'KESm', valueUSD: 6000, chainId: CELO, amount: '' }],
      [{ token: 'KESm', valueUSD: 6000, chainId: CELO, amount: 'not-a-bigint' }],
      [allocationFor('KESm', 2499, 129)],
      [allocationFor('KESm', 6000, 129, 42161)],
      [allocationFor('COPm', 6000, 4000)],
    ]) {
      mockFindOne(buildCycleDoc());
      const result = await loadCycleForExecution(
        '0xUSER',
        'cycle1',
        { chainId: CELO, allocations },
        NOW,
      );
      expect(result.kind).toBe('unsupported');
      if (result.kind === 'unsupported') expect(result.reason).toMatch(/does not hold enough KESm/);
    }
  });

  it('keeps the authority ceiling as input when the live pool quote is worse than the fiat reference', async () => {
    mockSizeMentoInputForOutputCap.mockImplementationOnce(async (args: {
      maxAmountIn: bigint;
      targetAmountOut: bigint;
    }) => quoteSizingResult({
      ...args,
      amountIn: args.maxAmountIn,
      expectedAmountOut: args.targetAmountOut / 2n,
      expectedAmountOutAtMaxInput: args.targetAmountOut / 2n,
      sizingConstraint: 'input-authority',
    }));
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    const authorityInput = baseUnitsForUsd(5000, 129);
    expect(result.context.executionPlan.amountIn).toBe(authorityInput);
    expect(result.context.executionPlan.executionQuote?.sizingConstraint).toBe('input-authority');
    expect(result.context.reasoning).toMatch(/payment cap binds/);
    expect(result.context.reasoning).toMatch(/expected output is about \$2,500/);
  });

  it('fails closed to advisory when the live Mento quote says the FX market is closed', async () => {
    mockSizeMentoInputForOutputCap.mockRejectedValueOnce(
      new Error('Mento FX market is closed — quotes resume when FX markets reopen.'),
    );
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('unsupported');
    if (result.kind !== 'unsupported') return;
    expect(result.reason).toMatch(/Mento FX market is closed/);
    expect(result.reason).toMatch(/advisory-only/);
  });

  it('fails closed to advisory when the route is paused rather than executing stale authority sizing', async () => {
    mockSizeMentoInputForOutputCap.mockRejectedValueOnce(
      new Error('Mento trading is currently paused for 0xKESM/0xCUSD'),
    );
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('unsupported');
    if (result.kind !== 'unsupported') return;
    expect(result.reason).toMatch(/paused for this route/);
    expect(result.reason).toMatch(/advisory-only/);
  });

  it('returns kind="unsupported" when no fresh conversion rate is available', async () => {
    mockGetLocalStableConversion.mockResolvedValueOnce(null);
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('unsupported');
    if (result.kind === 'unsupported') expect(result.reason).toMatch(/No fresh verifiable KES\/USD rate/);
  });

  it('returns kind="unsupported" (advisory) when the vault cannot fund the plan', async () => {
    mockFindOne(buildCycleDoc());
    const result = await loadCycleForExecution(
      '0xUSER',
      'cycle1',
      { chainId: CELO, allocations: [] },
      NOW,
    );
    expect(result.kind).toBe('unsupported');
    if (result.kind !== 'unsupported') return;
    expect(result.reason).toMatch(/does not hold enough KESm/);
  });

  it('returns kind="unsupported" for a non-USD target instead of buying cUSD and calling it protected', async () => {
    const doc = buildCycleDoc({ localCurrency: 'KES' });
    doc.targetCurrency = 'EUR';
    mockFindOne(doc);
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('unsupported');
    if (result.kind === 'unsupported') expect(result.reason).toMatch(/EUR-target/);
  });

  it('passes access filter userAddress + cycleId to PurchaseCycle.findOne', async () => {
    mockFindOne(buildCycleDoc());
    await loadCycleForExecution('0xUSER', 'cycle42', KES_VAULT, NOW);
    expect(PurchaseCycle.findOne).toHaveBeenCalledWith({ _id: 'cycle42', userAddress: '0xUSER' });
  });

  it('14-day-out cycle is exactly on the window boundary (inclusive)', async () => {
    mockFindOne(buildCycleDoc({ paymentDate: daysFromNow(CYCLE_AUTO_EXECUTION_WINDOW_DAYS) }));
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') return;
    expect(result.context.daysUntil).toBe(CYCLE_AUTO_EXECUTION_WINDOW_DAYS);
  });

  it('returns kind="transient" when PurchaseCycle.findOne throws (Mongo hiccup), preserving drawer visibility', async () => {
    // Simulate a transient Mongo error: findOne().lean() rejects.
    vi.mocked(PurchaseCycle.findOne).mockReturnValue({
      lean: vi.fn().mockRejectedValue(new Error('connection timed out')),
    } as never);
    const result = await loadCycleForExecution('0xUSER', 'cycle1', KES_VAULT, NOW);
    expect(result.kind).toBe('transient');
    if (result.kind !== 'transient') return;
    expect(result.error).toMatch(/connection timed out/);
  });
});

describe('cycle execution idempotency (claim / finish)', () => {
  beforeEach(() => {
    vi.mocked(PurchaseCycle.findOneAndUpdate).mockReset();
    vi.mocked(PurchaseCycle.updateOne).mockReset();
  });

  it('claimCycleExecution atomically guards on no prior execution attempt', async () => {
    vi.mocked(PurchaseCycle.findOneAndUpdate).mockReturnValue({
      lean: vi.fn().mockResolvedValue(buildCycleDoc()),
    } as never);
    const claimed = await claimCycleExecution('0xUSER', 'cycle1', NOW);
    expect(claimed).toBe(true);
    expect(PurchaseCycle.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: 'cycle1',
        userAddress: '0xUSER',
        status: 'active',
        monitoringEnabled: true,
        cycleProtectionExecutionStatus: { $exists: false },
      }),
      expect.objectContaining({
        $set: expect.objectContaining({ cycleProtectionExecutionStatus: 'claimed' }),
      }),
      expect.anything(),
    );
  });

  it('claimCycleExecution returns false when another tick already claimed the cycle', async () => {
    vi.mocked(PurchaseCycle.findOneAndUpdate).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
    const claimed = await claimCycleExecution('0xUSER', 'cycle1', NOW);
    expect(claimed).toBe(false);
  });

  it('finishCycleExecution marks executed cycles terminal and disables monitoring', async () => {
    vi.mocked(PurchaseCycle.updateOne).mockResolvedValue({} as never);
    await finishCycleExecution('0xUSER', 'cycle1', { status: 'executed', txHash: '0xabc' }, NOW);
    expect(PurchaseCycle.updateOne).toHaveBeenCalledWith(
      { _id: 'cycle1', userAddress: '0xUSER', cycleProtectionExecutionStatus: 'claimed' },
      expect.objectContaining({
        $set: expect.objectContaining({
          cycleProtectionExecutionStatus: 'executed',
          cycleProtectionTxHash: '0xabc',
          monitoringEnabled: false,
        }),
      }),
    );
  });

  it('finishCycleExecution marks failed cycles terminal (never auto-retried)', async () => {
    vi.mocked(PurchaseCycle.updateOne).mockResolvedValue({} as never);
    await finishCycleExecution('0xUSER', 'cycle1', { status: 'failed', error: 'swap reverted' }, NOW);
    expect(PurchaseCycle.updateOne).toHaveBeenCalledWith(
      { _id: 'cycle1', userAddress: '0xUSER', cycleProtectionExecutionStatus: 'claimed' },
      expect.objectContaining({
        $set: expect.objectContaining({
          cycleProtectionExecutionStatus: 'failed',
          cycleProtectionError: 'swap reverted',
          monitoringEnabled: false,
        }),
      }),
    );
  });
});
