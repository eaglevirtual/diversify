/**
 * Tests for the POST /api/agent/guardian-loop handler.
 *
 * The full execution loop depends on MongoDB, GuardianState, and live
 * swap execution. In isolation we test the auth gate, method validation,
 * and error response shape.
 *
 * Env-independent tests use a static import (fast). The env-dependent
 * tests (custom GUARDIAN_LOOP_SECRET) use dynamic import with resetModules.
 *
 * Mock-path note: vi.mock/vi.doMock specifiers must match the handler's
 * import IDs exactly (`@/lib/vault/...`). A relative-path mismatch silently
 * mocks a nonexistent module and lets the real one load — which used to
 * hang the suite on real Mongo connection attempts.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock-path note: the handler imports these as deep leaves (never the
// barrel), so each leaf is mocked at the specifier the handler uses —
// mocking the barrel would no longer intercept anything.
vi.mock('@diversifi/shared/src/services/cognee-memory-service', () => ({
  cogneeMemoryService: {
    persistInteraction: vi.fn().mockReturnValue({ catch: vi.fn() }),
    isAvailable: vi.fn().mockReturnValue(false),
    sweepStaleMemories: vi.fn().mockResolvedValue({ swept: 0, attempted: 0, evicted: 0 }),
  },
}));
vi.mock('@diversifi/shared/src/services/memory-consolidation-service', () => ({
  memoryConsolidationService: {
    consolidate: vi.fn().mockResolvedValue({
      consolidated: false,
      rawMemoriesRead: 0,
      profileStatements: [],
      provider: null,
      model: null,
      evicted: 0,
      reason: 'memory_service_unavailable',
    }),
  },
}));
vi.mock('@diversifi/shared/src/services/recommendation-ledger.service', () => ({
  recommendationLedgerService: {
    recordRecommendation: vi.fn().mockResolvedValue({
      status: 'anchored',
      txHash: '0xmocked',
      explorerUrl: 'https://explorer.example.com/tx/0xmocked',
      id: 'mock-id',
    }),
    // The handler calls mirrorRecommendationToZeroG right after
    // recordRecommendation in the same `result.executed > 0` branch. Without
    // this mock the call is `undefined({...})` which throws synchronously.
    mirrorRecommendationToZeroG: vi.fn().mockResolvedValue({
      status: 'pending',
      chainId: 16661,
      txHash: '',
      explorerUrl: '',
    }),
  },
}));
vi.mock('@diversifi/shared/src/config/index', async (importOriginal) => {
  // Spread the real module: config/chain-capabilities imports NETWORKS back
  // from ./index (intra-package cycle), so a bare factory breaks the
  // transitive load. Override only what the handler reads.
  const actual = await importOriginal<typeof import('@diversifi/shared/src/config/index')>();
  return {
    ...actual,
    CELO_TOKEN_ADDRESS_BY_SYMBOL: {
      cUSD: '0xCUSD',
      cEUR: '0xCEUR',
    },
  };
});
vi.mock('@diversifi/shared/src/utils/security', () => ({
  constantTimeEqual: (a: string, b: string) => a === b,
}));
vi.mock('@diversifi/shared/src/types/strategy', () => ({
  deriveLedgerRoutingContextFromVault: vi.fn().mockReturnValue(undefined),
}));
vi.mock('@diversifi/shared/src/services/vault/celo-usd-valuation', () => ({
  buildCeloUsdPerTokenResolver: vi.fn().mockResolvedValue(() => 1),
}));

vi.mock('@/lib/mongodb', () => ({
  default: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/models/Permission', () => ({
  Permission: {
    find: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue([]),
    }),
  },
}));

vi.mock('@/lib/vault/store', () => ({ vaultStore: {} }));
vi.mock('@/lib/vault/executor', () => ({
  smartAccountExecutor: {},
  getActiveProvider: () => null,
  isAutonomyEligibleChain: () => true,
}));
vi.mock('@/lib/vault/guardian-state', () => ({
  getGuardianState: vi.fn().mockResolvedValue(null),
  updateGuardianState: vi.fn().mockResolvedValue(undefined),
  claimExecutionLock: vi.fn().mockResolvedValue('mock-token'),
  releaseExecutionLock: vi.fn().mockResolvedValue(undefined),
  dequeueRecommendation: vi.fn().mockResolvedValue(true),
  pushAnchorHistory: vi.fn().mockReturnValue([]),
  appendDecisionLog: vi.fn().mockResolvedValue(undefined),
  resolveRecommendationQueue: (state: { recommendationQueue?: unknown[]; latestRecommendation?: unknown } | null) =>
    state?.recommendationQueue ?? (state?.latestRecommendation ? [state.latestRecommendation] : []),
}));

vi.mock('@/lib/guardian/cycle-monitor-run', () => ({
  runCycleMonitor: vi.fn().mockResolvedValue({
    checked: 0,
    proposalWindowDays: 14,
    results: [],
  }),
}));

// The handler records its terminal outcome for /api/agent/status at the end
// of every run. Mock the run-status lib so that write (a real mongoose model)
// never hangs the suite on an unconnected model buffer.
vi.mock('@/lib/guardian-run-status', () => ({
  recordGuardianRun: vi.fn().mockResolvedValue(undefined),
}));

// The execute-success path snapshots Guardian state to 0G DA
// (zeroGPersistenceService.snapshotGuardianState). Without this mock, a
// leaked VAULT_PRIVATE_KEY (from .env.local) made the storage service take
// its real-upload branch and hang the suite on the testnet indexer until
// the 5s timeout — exactly the three execute-path tests, and only those.
// Mocked at the persistence boundary so the handler's own snapshot/record
// logic (cid → latestDaSnapshot) still runs.
vi.mock('@diversifi/shared-0g/src/services/persistence-service', () => ({
  zeroGPersistenceService: {
    snapshotGuardianState: vi
      .fn()
      .mockResolvedValue({ cid: 'mock-da-cid', url: 'https://mock.0g/ipfs/mock-da-cid' }),
  },
}));

import handler from '@/pages/api/agent/guardian-loop';

type ApiMock = {
  method?: string;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
};

type ResMock = {
  statusCode?: number;
  body?: unknown;
  setHeader: (k: string, v: string) => void;
  status: (code: number) => ResMock;
  json: (b: unknown) => ResMock;
};

function makeRes(): ResMock {
  return {
    setHeader: () => {},
    status(code) { this.statusCode = code; return this; },
    json(b) { this.body = b; return this; },
  };
}

describe('POST /api/agent/guardian-loop', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  // ─── Env-independent tests (fast, static import) ────────────────────────
  it('rejects non-POST with 405', async () => {
    const req: ApiMock = { method: 'GET', headers: {} };
    const res = makeRes();
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(405);
  });

  it('rejects missing auth header with 401', async () => {
    const req: ApiMock = { method: 'POST', headers: {} };
    const res = makeRes();
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(401);
  });

  it('rejects wrong auth header with 401', async () => {
    const req: ApiMock = {
      method: 'POST',
      headers: { 'x-guardian-secret': 'wrong-secret' },
    };
    const res = makeRes();
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(401);
  });

  // ─── Env-dependent tests (dynamic import to pick up env vars) ───────────
  it('accepts correct auth header and returns loop result', async () => {
    vi.resetModules();
    process.env.GUARDIAN_LOOP_SECRET = 'test-secret';
    const mod = await import('@/pages/api/agent/guardian-loop');
    const req: ApiMock = {
      method: 'POST',
      headers: { 'x-guardian-secret': 'test-secret' },
    };
    const res = makeRes();
    await mod.default(req as never, res as never);
    expect(res.statusCode).toBe(200);
    const body = res.body as any;
    expect(body).toHaveProperty('success');
    expect(body).toHaveProperty('timestamp');
    expect(body).toHaveProperty('permissionsChecked');
    expect(body).toHaveProperty('executionsAttempted');
    expect(body).toHaveProperty('executionsSucceeded');
    expect(body).toHaveProperty('results');
    expect(Array.isArray(body.results)).toBe(true);
  });

  it('accepts secret via request body as fallback', async () => {
    vi.resetModules();
    process.env.GUARDIAN_LOOP_SECRET = 'body-secret';
    const mod = await import('@/pages/api/agent/guardian-loop');
    const req: ApiMock = {
      method: 'POST',
      headers: {},
      body: { secret: 'body-secret' },
    };
    const res = makeRes();
    await mod.default(req as never, res as never);
    expect(res.statusCode).toBe(200);
  });
});

// ─── Phase 5: cycle-aware Guardian execution integration ────────────────────
// The full handler covers a lot of state (Mongo + Mongoose + queue + ledger).
// We exercise the paths that closed the architectural gap in the docs
// (cycle-aware execution, opt-out fallback, missing-cycle drop, unfunded
// plan → advisory, two-tick idempotency), plus a regression guard that
// non-cycle recommendations still stamp AUTONOMOUS_REBALANCE on-chain.
// Pure-helper tests for the cycle business rules live in
// `lib/guardian/__tests__/cycle-execution.test.ts`.

describe('Phase 5: cycle-aware Guardian execution integration', () => {
  type CycleDoc = Record<string, unknown> | null;

  function buildCycleRecommendation(overrides: Record<string, unknown> = {}) {
    return {
      capturedAt: new Date().toISOString(),
      source: 'cycle-monitor',
      action: 'CYCLE_PROTECTION',
      cycleId: 'cycle1',
      localCurrency: 'KES',
      confidence: 0.75,
      executionEligibility: 'manual_review',
      ...overrides,
    };
  }

  const KES_PER_USD = 129;
  const kesBaseUnitsForUsd = (usd: number) =>
    (BigInt(Math.floor(usd * KES_PER_USD * 1_000_000)) * 1_000_000_000_000n).toString();
  const kesConversion = {
    currency: 'KES',
    localPerUsd: KES_PER_USD,
    usdPerToken: 1 / KES_PER_USD,
    rateDate: '2026-07-14',
    sourceNote: 'test FX rate',
  };

  /**
   * Registers stateful mocks and returns the mutable holder for the
   * PurchaseCycle doc. `findOneAndUpdate` (claim) and `updateOne` (finish)
   * emulate the real atomic guards by mutating the held doc, so a second
   * cron tick observes the terminal execution status exactly like Mongo would.
   */
  function setupTestMocks(opts: {
    autoExecuteCycleProtection: boolean;
    cycleDoc: CycleDoc;
    recommendationQueue: Array<Record<string, unknown>>;
    vaultAllocations?: Array<Record<string, unknown>>;
    /** Pass null to simulate an unconfigured ERC-7710 provider. */
    provider?: { name: string } | null;
    /** Chains where isAutonomyEligibleChain returns true (default: all). */
    eligibleChains?: number[];
  }) {
    const state = { cycleDoc: opts.cycleDoc };

    vi.doMock('@diversifi/shared/src/services/fx-drag/local-stable-conversion', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@diversifi/shared/src/services/fx-drag/local-stable-conversion')>();
      return {
        ...actual,
        getLocalStableConversion: vi.fn().mockResolvedValue(kesConversion),
      };
    });

    // Use the alias path (`@/models/PurchaseCycle`) to match how
    // `lib/guardian/cycle-execution.ts` imports the model — prevents a real
    // PurchaseCycle model from being loaded via the dynamic import chain.
    vi.doMock('@/models/PurchaseCycle', () => ({
      PurchaseCycle: {
        findOne: vi.fn().mockImplementation(() => ({
          lean: vi.fn().mockImplementation(async () => state.cycleDoc),
        })),
        findOneAndUpdate: vi.fn().mockImplementation(() => ({
          lean: vi.fn().mockImplementation(async () => {
            const doc = state.cycleDoc as Record<string, unknown> | null;
            if (!doc || doc.cycleProtectionExecutionStatus || doc.status !== 'active' || !doc.monitoringEnabled) {
              return null;
            }
            state.cycleDoc = { ...doc, cycleProtectionExecutionStatus: 'claimed' };
            return state.cycleDoc;
          }),
        })),
        updateOne: vi.fn().mockImplementation(async (_filter, update: Record<string, any>) => {
          const doc = state.cycleDoc as Record<string, unknown> | null;
          if (doc && update?.$set) {
            state.cycleDoc = { ...doc, ...update.$set };
          }
          return {};
        }),
      },
    }));
    vi.doMock('@/models/Permission', () => ({
      Permission: {
        find: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            {
              userAddress: '0xUSER',
              vaultId: 'VID',
              autonomyLevel: 'GUARDIAN',
              dailyLimitUSD: 10000,
              spendingLimitUSD: 100000,
              allowedTokens: ['*'],
              allowedActions: ['swap'],
              totalSpentUSD: 100,
              firstAutoExecutionConfirmed: true,
              autoExecuteCycleProtection: opts.autoExecuteCycleProtection,
              spentTodayUSD: 0,
              spentDate: '2026-07-14',
              status: 'active',
              expiresAt: 0,
              chainId: 42220,
            },
          ]),
        }),
      },
    }));
    vi.doMock('@/lib/vault/store', () => ({
      vaultStore: {
        findVaultByUser: vi.fn().mockResolvedValue({
          _id: 'VID',
          userAddress: '0xUSER',
          strategy: 'global',
          allocations: opts.vaultAllocations ?? [
            { token: 'KESm', amount: kesBaseUnitsForUsd(6000), valueUSD: 6000, chainId: 42220 },
          ],
        }),
      },
    }));
    const allocations = opts.vaultAllocations ?? [
      { token: 'KESm', amount: kesBaseUnitsForUsd(6000), valueUSD: 6000, chainId: 42220 },
    ];
    const liveAllocations = allocations.map((allocation) => ({
      amount: kesBaseUnitsForUsd(Number(allocation.valueUSD ?? 0)),
      ...allocation,
    }));
    vi.doMock('@/lib/vault/executor', () => ({
      smartAccountExecutor: {
        getHoldings: vi.fn().mockResolvedValue(liveAllocations),
      },
      getActiveProvider: () => (opts.provider === null ? null : { name: 'metamask-delegation' }),
      isAutonomyEligibleChain: (chainId: number) => opts.eligibleChains?.includes(chainId) ?? true,
    }));
    vi.doMock('@/lib/vault/guardian-state', () => ({
      getGuardianState: vi.fn().mockResolvedValue({
        recommendationQueue: opts.recommendationQueue,
      }),
      updateGuardianState: vi.fn().mockResolvedValue(undefined),
      claimExecutionLock: vi.fn().mockResolvedValue('mock-token'),
      releaseExecutionLock: vi.fn().mockResolvedValue(undefined),
      dequeueRecommendation: vi.fn().mockResolvedValue(true),
      pushAnchorHistory: vi.fn().mockReturnValue([]),
      appendDecisionLog: vi.fn().mockResolvedValue(undefined),
      resolveRecommendationQueue: (s: { recommendationQueue?: unknown[] } | null) =>
        s?.recommendationQueue ?? [],
    }));
    const rebalance = vi.fn().mockResolvedValue({
      executed: 1,
      skipped: 0,
      failed: 0,
      transactions: [],
      totalFeesUSD: 0,
      results: [
        {
          status: 'executed',
          tokenIn: 'KESm',
          tokenOut: 'cUSD',
          amountUSD: 5000,
          reason: 'cycle',
          txHash: '0xcycle',
        },
      ],
    });
    vi.doMock('@diversifi/shared/src/services/vault/vault.service', () => ({
      VaultService: vi.fn().mockImplementation(() => ({ rebalance })),
    }));

    return { state, rebalance };
  }

  async function runTick(mod: { default: typeof handler }) {
    const req: ApiMock = {
      method: 'POST',
      headers: { 'x-guardian-secret': 'cycle-secret' },
    };
    const res = makeRes();
    await mod.default(req as never, res as never);
    expect(res.statusCode).toBe(200);
    return res.body as any;
  }

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.GUARDIAN_LOOP_SECRET = 'cycle-secret';
  });

  it('executes CYCLE_PROTECTION via the verified KESm→cUSD plan + on-chain CYCLE_PROTECTION label', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: true,
      cycleDoc: {
        _id: 'cycle1',
        userAddress: '0xUSER',
        localCurrency: 'KES',
        targetCurrency: 'USD',
        paymentDate: new Date(Date.now() + 7 * 86400 * 1000),
        targetAmountUsd: 5000,
        monitoringEnabled: true,
        status: 'active',
      },
      recommendationQueue: [buildCycleRecommendation()],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(1);
    const ok = body.results.find((r: any) => r.status === 'success');
    expect(ok).toBeDefined();

    // The swap must be the fail-closed plan derived from the cycle: spend the
    // local Mento stable the vault verifiably holds, buy cUSD — never a
    // symbol the Celo registry can't resolve.
    expect(rebalance).toHaveBeenCalledTimes(1);
    const [, recs] = rebalance.mock.calls[0];
    expect(recs[0]).toMatchObject({
      action: 'swap',
      tokenIn: 'KESm',
      tokenOut: 'cUSD',
      amountIn: kesBaseUnitsForUsd(5000),
      estimatedAmountUSD: 5000,
    });

    // PHASE 5 ASSERTION: ledger must be stamped with CYCLE_PROTECTION,
    // not AUTONOMOUS_REBALANCE — cycle-driven executions need to be
    // grep-able separately from generic rebalances on the ledger.
    const { recommendationLedgerService } = await import('@diversifi/shared/src/services/recommendation-ledger.service');
    const calls = vi.mocked(recommendationLedgerService.recordRecommendation).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const firstCallArgs = calls[0][0];
    expect(firstCallArgs.action).toBe('CYCLE_PROTECTION');
    expect(firstCallArgs.targetToken).toBe('cUSD');
    expect(firstCallArgs.servingModel).toBe('guardian-loop-cycle');
    expect(firstCallArgs.reasoning).toMatch(/Auto-protected KES/);

    // Guardian memory is opt-in: a successful execution must NOT write
    // anything to memory. The ledger record above is the only record.
    const { cogneeMemoryService } = await import('@diversifi/shared/src/services/cognee-memory-service');
    expect(cogneeMemoryService.persistInteraction).not.toHaveBeenCalled();
  });

  it('executes only the capped protection amount for partial payment coverage', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: true,
      cycleDoc: {
        _id: 'cycle1',
        userAddress: '0xUSER',
        localCurrency: 'KES',
        targetCurrency: 'USD',
        paymentDate: new Date(Date.now() + 7 * 86400 * 1000),
        targetAmountUsd: 5000,
        maxProtectionAmountUsd: 2000,
        monitoringEnabled: true,
        status: 'active',
      },
      recommendationQueue: [buildCycleRecommendation()],
      vaultAllocations: [{ token: 'KESm', amount: kesBaseUnitsForUsd(2500), valueUSD: 2500, chainId: 42220 }],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(1);
    const [, recs] = rebalance.mock.calls[0];
    expect(recs[0]).toMatchObject({
      tokenIn: 'KESm',
      tokenOut: 'cUSD',
      amountIn: kesBaseUnitsForUsd(2000),
      estimatedAmountUSD: 2000,
    });
    expect(recs[0].reason).toMatch(/\$2,000 of the \$5,000 payment/);
  });

  it('a protected cycle cannot execute twice across consecutive cron ticks', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: true,
      cycleDoc: {
        _id: 'cycle1',
        userAddress: '0xUSER',
        localCurrency: 'KES',
        targetCurrency: 'USD',
        paymentDate: new Date(Date.now() + 7 * 86400 * 1000),
        targetAmountUsd: 5000,
        monitoringEnabled: true,
        status: 'active',
      },
      // The mocked getGuardianState returns this same queue on BOTH ticks —
      // simulating a raced re-enqueue that survives the first dequeue.
      recommendationQueue: [buildCycleRecommendation()],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');

    const tick1 = await runTick(mod);
    expect(tick1.executionsSucceeded).toBe(1);

    // Tick 2 sees the cycle's terminal execution status (persisted by
    // finishCycleExecution on tick 1) and must drop the proposal instead of
    // trading again.
    const tick2 = await runTick(mod);
    expect(tick2.executionsSucceeded).toBe(0);
    const dropped = tick2.results.find((r: any) => r.status === 'cycle_unavailable');
    expect(dropped).toBeDefined();
    expect(rebalance).toHaveBeenCalledTimes(1);
  });

  it('leaves CYCLE_PROTECTION advisory when Permission.autoExecuteCycleProtection is false', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: false, // user has NOT opted in
      cycleDoc: {
        _id: 'cycle1',
        userAddress: '0xUSER',
        localCurrency: 'KES',
        targetCurrency: 'USD',
        paymentDate: new Date(Date.now() + 7 * 86400 * 1000),
        targetAmountUsd: 5000,
        monitoringEnabled: true,
        status: 'active',
      },
      recommendationQueue: [buildCycleRecommendation()],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(0);
    expect(rebalance).not.toHaveBeenCalled();
    const advisory = body.results.find((r: any) => r.status === 'advisory_pending_user_review');
    expect(advisory).toBeDefined();
    // The decline is journaled (not just returned in the cron body) so the
    // user's drawer can answer "why did the Guardian not move?"
    expect(body.declinesJournaled).toBe(1);
  });

  it('keeps CYCLE_PROTECTION advisory (cycle_advisory_only) when the vault cannot fund the plan', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: true,
      cycleDoc: {
        _id: 'cycle1',
        userAddress: '0xUSER',
        localCurrency: 'KES',
        targetCurrency: 'USD',
        paymentDate: new Date(Date.now() + 7 * 86400 * 1000),
        targetAmountUsd: 5000,
        monitoringEnabled: true,
        status: 'active',
      },
      recommendationQueue: [buildCycleRecommendation()],
      vaultAllocations: [], // no KESm held — plan is unfundable
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(0);
    expect(rebalance).not.toHaveBeenCalled();
    const advisory = body.results.find((r: any) => r.status === 'cycle_advisory_only');
    expect(advisory).toBeDefined();
    expect(advisory.reason).toMatch(/does not hold enough KESm/);
    expect(body.declinesJournaled).toBe(1);
  });

  it('drops CYCLE_PROTECTION with cycle_unavailable when matching PurchaseCycle is missing', async () => {
    setupTestMocks({
      autoExecuteCycleProtection: true,
      cycleDoc: null, // cycle was deleted / never saved
      recommendationQueue: [buildCycleRecommendation({ cycleId: 'ghost' })],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(0);
    const stale = body.results.find((r: any) => r.status === 'cycle_unavailable');
    expect(stale).toBeDefined();
    expect(stale.reason).toMatch(/no longer active, monitoring disabled, or outside the 14-day/);
    expect(body.declinesJournaled).toBe(1);
  });

  it('falls back to a one-tap proposal when the ERC-7710 provider is unconfigured', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: false,
      cycleDoc: null,
      provider: null, // GUARDIAN_SESSION_PRIVATE_KEY / bundler absent
      recommendationQueue: [
        {
          capturedAt: new Date().toISOString(),
          source: 'advisor-analysis',
          action: 'SWAP',
          targetToken: 'cUSD',
          tradeAmountUSD: 100,
          confidence: 0.75,
          executionEligibility: 'guardian_eligible',
        },
      ],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(0);
    expect(rebalance).not.toHaveBeenCalled();
    const pending = body.results.find((r: any) => r.status === 'advisory_pending_user_review');
    expect(pending).toBeDefined();
    expect(pending.reason).toMatch(/not configured/);
    expect(body.declinesJournaled).toBe(1);
  });

  it('falls back to a one-tap proposal when the permission chain is not autonomy-eligible', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: false,
      cycleDoc: null,
      eligibleChains: [], // permission sits on 42220; nothing eligible
      recommendationQueue: [
        {
          capturedAt: new Date().toISOString(),
          source: 'advisor-analysis',
          action: 'SWAP',
          targetToken: 'cUSD',
          tradeAmountUSD: 100,
          confidence: 0.75,
          executionEligibility: 'guardian_eligible',
        },
      ],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(0);
    expect(rebalance).not.toHaveBeenCalled();
    const pending = body.results.find((r: any) => r.status === 'advisory_pending_user_review');
    expect(pending).toBeDefined();
    expect(pending.reason).toMatch(/does not support on-chain-enforced autonomy/);
    expect(body.declinesJournaled).toBe(1);
  });

  it('regression guard: non-cycle proposal still uses AUTONOMOUS_REBALANCE on-chain label', async () => {
    setupTestMocks({
      autoExecuteCycleProtection: false, // irrelevant for non-cycle
      cycleDoc: null,
      recommendationQueue: [
        {
          capturedAt: new Date().toISOString(),
          source: 'advisor-analysis',
          action: 'SWAP',
          targetToken: 'cUSD',
          tradeAmountUSD: 100,
          confidence: 0.75,
          executionEligibility: 'guardian_eligible',
        },
      ],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(1);

    const { recommendationLedgerService } = await import('@diversifi/shared/src/services/recommendation-ledger.service');
    const calls = vi.mocked(recommendationLedgerService.recordRecommendation).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const firstCallArgs = calls[0][0];
    // Non-cycle path must NOT have been changed by the Phase 5 commit.
    expect(firstCallArgs.action).toBe('AUTONOMOUS_REBALANCE');
    expect(firstCallArgs.servingModel).toBe('guardian-loop');
  });

  it('never auto-executes an off-rail target (PAXG on Arbitrum) as a Celo swap', async () => {
    const { rebalance } = setupTestMocks({
      autoExecuteCycleProtection: false,
      cycleDoc: null,
      recommendationQueue: [
        {
          capturedAt: new Date().toISOString(),
          source: 'advisor-analysis',
          action: 'BUY',
          targetToken: 'PAXG',
          targetChainId: 42161,
          tradeAmountUSD: 100,
          confidence: 0.9,
          executionEligibility: 'guardian_eligible',
        },
      ],
    });

    const mod = await import('@/pages/api/agent/guardian-loop');
    const body = await runTick(mod);

    expect(body.executionsSucceeded).toBe(0);
    expect(rebalance).not.toHaveBeenCalled();
    expect(body.results.find((r: any) => r.status === 'advisory_pending_user_review')).toBeDefined();
  });
});
