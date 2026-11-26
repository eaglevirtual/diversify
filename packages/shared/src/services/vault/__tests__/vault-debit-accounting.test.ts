import { describe, expect, it, vi } from 'vitest';
import {
  VaultService,
  type RebalanceRecommendation,
  type Vault,
  type VaultExecutor,
  type VaultPermission,
  type VaultStore,
} from '../vault.service';

const KES_PER_USD = 129;
const kesBaseUnits = (tokens: number) =>
  (BigInt(Math.floor(tokens * 1_000_000)) * 1_000_000_000_000n).toString();

function harness(permissionOverrides: Partial<VaultPermission> = {}) {
  const vault = {
    _id: 'v1',
    userAddress: '0x1111111111111111111111111111111111111111',
    vaultType: 'circle',
    strategy: 'global',
    status: 'active',
    allocations: [],
  } as unknown as Vault;
  const permission = {
    _id: 'p1',
    vaultId: 'v1',
    userAddress: vault.userAddress,
    sessionKeyAddress: '0xsess',
    spendingLimitUSD: 500,
    dailyLimitUSD: 100.01,
    allowedActions: ['swap'],
    allowedTokens: ['cUSD'],
    expiresAt: 0,
    autonomyLevel: 'GUARDIAN',
    chainId: 42220,
    nonce: '1',
    signature: '0xsig',
    spentTodayUSD: 0,
    spentDate: new Date().toISOString().slice(0, 10),
    totalSpentUSD: 0,
    firstAutoExecutionConfirmed: true,
    status: 'active',
    ...permissionOverrides,
  } as VaultPermission;
  const store = {
    findVaultById: vi.fn().mockResolvedValue(vault),
    findVaultByUser: vi.fn().mockResolvedValue(vault),
    findActivePermission: vi.fn().mockResolvedValue(permission),
    createVault: vi.fn(),
    updateVault: vi.fn().mockResolvedValue({}),
    createPermission: vi.fn(),
    updatePermission: vi.fn().mockResolvedValue({}),
    createTransaction: vi.fn().mockImplementation(async (tx) => tx),
    findTransactions: vi.fn().mockResolvedValue([]),
  } as unknown as VaultStore;
  const executor: VaultExecutor = {
    getHoldings: vi.fn().mockResolvedValue([]),
    executeSwap: vi.fn().mockResolvedValue({ txHash: '0xexec', amountOut: '1' }),
  };
  return { store, executor, permission };
}

const kesToCusdRec = (tokens: number, estimate = 10): RebalanceRecommendation => ({
  action: 'swap',
  urgency: 'high',
  tokenIn: 'KESm',
  tokenInAddress: '0x456a3D042C0DbD3db53D5489e98dFb038553B0d0',
  tokenOut: 'cUSD',
  tokenOutAddress: '0x765DE816845861e75A25fCA122bb6898B8B1282a',
  amountIn: kesBaseUnits(tokens),
  reason: 'test local-stable debit valuation',
  estimatedAmountUSD: estimate,
});

describe('VaultService permission debit accounting', () => {
  it('records and accumulates the independently FX-valued input debit, not the caller estimate', async () => {
    const { store, executor } = harness();
    const service = new VaultService(store, executor, () => 1 / KES_PER_USD);

    const result = await service.rebalance('v1', [kesToCusdRec(12_900, 10)]);

    expect(result.executed).toBe(1);
    expect(result.results[0].amountUSD).toBeCloseTo(100);
    expect(store.createTransaction).toHaveBeenCalledWith(expect.objectContaining({
      amountUSD: expect.closeTo(100),
    }));
    expect(store.updatePermission).toHaveBeenCalledWith('p1', expect.objectContaining({
      spentTodayUSD: expect.closeTo(100),
      totalSpentUSD: expect.closeTo(100),
    }));
  });

  it('does not execute when the independently valued debit exceeds the daily cap despite a low estimate', async () => {
    const { store, executor } = harness({ dailyLimitUSD: 100 });
    const service = new VaultService(store, executor, () => 1 / KES_PER_USD);

    const result = await service.rebalance('v1', [kesToCusdRec(13_000, 10)]);

    expect(result.executed).toBe(0);
    expect(result.skipped).toBe(1);
    expect(result.results[0].reason).toMatch(/Daily limit exceeded/);
    expect(executor.executeSwap).not.toHaveBeenCalled();
    expect(store.updatePermission).not.toHaveBeenCalled();
  });
});
