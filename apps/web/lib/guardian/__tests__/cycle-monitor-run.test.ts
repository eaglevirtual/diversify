// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCycleFind = vi.fn();
const mockPermissionFindOne = vi.fn();
const mockEnqueueRecommendation = vi.fn();
const mockGetGuardianState = vi.fn();

vi.mock('@/models/PurchaseCycle', () => ({
  PurchaseCycle: {
    find: (...args: unknown[]) => mockCycleFind(...args),
  },
}));
vi.mock('@/models/Permission', () => ({
  Permission: {
    findOne: (...args: unknown[]) => mockPermissionFindOne(...args),
  },
}));
vi.mock('@/lib/vault/guardian-state', () => ({
  enqueueRecommendation: (...args: unknown[]) => mockEnqueueRecommendation(...args),
  getGuardianState: (...args: unknown[]) => mockGetGuardianState(...args),
  recommendationIdentityKey: (rec: { source?: string; cycleId?: string; capturedAt?: string }) =>
    rec.source === 'cycle-monitor' && rec.cycleId ? `cycle-monitor:${rec.cycleId}` : rec.capturedAt,
}));

import { runCycleMonitor } from '@/lib/guardian/cycle-monitor-run';

const NOW = new Date('2027-01-01T00:00:00Z');
const PAYMENT_DATE = new Date('2027-01-10T00:00:00Z');

function cycle(overrides: Record<string, unknown> = {}) {
  return {
    _id: 'cycle1',
    userAddress: '0xUSER',
    localCurrency: 'KES',
    targetCurrency: 'USD',
    paymentDate: PAYMENT_DATE,
    targetAmountUsd: 5000,
    monitoringEnabled: true,
    status: 'active',
    ...overrides,
  };
}

function mockMonitored(cycles: unknown[]) {
  const query = {
    sort: () => query,
    limit: () => query,
    lean: async () => cycles,
  };
  mockCycleFind.mockReturnValue(query);
}

function mockNoPermission() {
  mockPermissionFindOne.mockReturnValue({ lean: async () => null });
}

beforeEach(() => {
  mockCycleFind.mockReset();
  mockPermissionFindOne.mockReset();
  mockEnqueueRecommendation.mockReset();
  mockGetGuardianState.mockReset();
  mockNoPermission();
  mockGetGuardianState.mockResolvedValue(null);
});

describe('runCycleMonitor payment protection bounds', () => {
  it('enqueues a proposal whose contract and snapshot carry the payment cap', async () => {
    mockMonitored([cycle({ maxProtectionAmountUsd: 2000 })]);
    const summary = await runCycleMonitor(NOW);
    expect(summary.results).toEqual([{ userAddress: '0xUSER', cycleId: 'cycle1', status: 'proposed' }]);
    const [, proposal] = mockEnqueueRecommendation.mock.calls[0];
    expect(proposal.maxProtectionAmountUsd).toBe(2000);
    expect(proposal.contract.proposal).toContain('$2,000 of the $5,000 payment');
    expect(proposal.contract.guardianBounds).toContain('your payment cap sets the maximum');
  });

  it('does not re-enqueue an unchanged queued proposal', async () => {
    mockMonitored([cycle({ maxProtectionAmountUsd: 2000 })]);
    mockGetGuardianState.mockResolvedValue({
      recommendationQueue: [{
        capturedAt: '2027-01-01T00:00:00.000Z',
        source: 'cycle-monitor',
        cycleId: 'cycle1',
        paymentDate: '2027-01-10',
        localCurrency: 'KES',
        targetAmountUsd: 5000,
        maxProtectionAmountUsd: 2000,
      }],
    });
    const summary = await runCycleMonitor(NOW);
    expect(summary.results[0].status).toBe('already_queued');
    expect(mockEnqueueRecommendation).not.toHaveBeenCalled();
  });

  it('replaces a queued proposal when the user narrows the protection cap', async () => {
    mockMonitored([cycle({ maxProtectionAmountUsd: 1500 })]);
    mockGetGuardianState.mockResolvedValue({
      recommendationQueue: [{
        capturedAt: '2027-01-01T00:00:00.000Z',
        source: 'cycle-monitor',
        cycleId: 'cycle1',
        paymentDate: '2027-01-10',
        localCurrency: 'KES',
        targetAmountUsd: 5000,
        maxProtectionAmountUsd: 2000,
      }],
    });
    const summary = await runCycleMonitor(NOW);
    expect(summary.results[0].status).toBe('reproposed_terms_changed');
    const [, proposal] = mockEnqueueRecommendation.mock.calls[0];
    expect(proposal.maxProtectionAmountUsd).toBe(1500);
    expect(proposal.contract.proposal).toContain('$1,500 of the $5,000 payment');
  });

  it('skips a malformed stored bound without stopping other cycles', async () => {
    mockMonitored([
      cycle({ maxProtectionAmountUsd: 6000 }),
      cycle({ _id: 'cycle2', userAddress: '0xUSER2', maxProtectionAmountUsd: 1000 }),
    ]);
    const summary = await runCycleMonitor(NOW);
    expect(summary.results).toEqual([
      { userAddress: '0xUSER', cycleId: 'cycle1', status: 'invalid_protection_bound' },
      { userAddress: '0xUSER2', cycleId: 'cycle2', status: 'proposed' },
    ]);
    expect(mockEnqueueRecommendation).toHaveBeenCalledTimes(1);
  });
});
