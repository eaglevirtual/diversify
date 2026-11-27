import { describe, expect, it, vi } from 'vitest';
import type { CycleProtectionPreview } from '@diversifi/shared/src/types/cycle-protection-preview';
import { reviewGuardianCycleProtectionMove } from '../guardian-cycle-protection-review';

const readyPreview = {
  status: 'ready',
  prefill: {
    fromToken: 'KESm',
    toToken: 'USDm',
    amount: '4987.123456',
    fromChainId: 42220,
    toChainId: 42220,
    reason: 'Payment protection sized by the live Mento quote',
  },
} as CycleProtectionPreview;

function harness() {
  return {
    navigateToSwap: vi.fn(),
    openCycleInspector: vi.fn(),
    signMessage: vi.fn(async () => '0xsigned'),
  };
}

describe('reviewGuardianCycleProtectionMove', () => {
  it('hands Exchange the exact live quote-sized input with guardian origin', async () => {
    const nav = harness();
    const fetchPreview = vi.fn(async () => readyPreview);

    const result = await reviewGuardianCycleProtectionMove({
      cycleId: 'cycle-1',
      userAddress: '0x1111111111111111111111111111111111111111',
      signMessage: nav.signMessage,
      navigateToSwap: nav.navigateToSwap,
      openCycleInspector: nav.openCycleInspector,
      fetchPreview,
    });

    expect(result).toBe('exchange');
    expect(fetchPreview).toHaveBeenCalledWith({
      cycleId: 'cycle-1',
      userAddress: '0x1111111111111111111111111111111111111111',
      signMessage: nav.signMessage,
    });
    expect(nav.navigateToSwap).toHaveBeenCalledWith({
      fromToken: 'KESm',
      toToken: 'USDm',
      amount: '4987.123456',
      fromChainId: 42220,
      toChainId: 42220,
      reason: 'Payment protection sized by the live Mento quote',
      origin: { source: 'guardian' },
    });
    expect(nav.openCycleInspector).not.toHaveBeenCalled();
  });

  it('a blocked preview opens the cycle inspector and never prefills Exchange', async () => {
    const nav = harness();
    const fetchPreview = vi.fn(async () => ({ ...readyPreview, status: 'blocked', prefill: undefined }) as CycleProtectionPreview);

    const result = await reviewGuardianCycleProtectionMove({
      cycleId: 'cycle-1',
      userAddress: '0x1111111111111111111111111111111111111111',
      signMessage: nav.signMessage,
      navigateToSwap: nav.navigateToSwap,
      openCycleInspector: nav.openCycleInspector,
      fetchPreview,
    });

    expect(result).toBe('inspector');
    expect(nav.openCycleInspector).toHaveBeenCalledWith('cycle-1');
    expect(nav.navigateToSwap).not.toHaveBeenCalled();
  });

  it('preview/API failures fail closed to the cycle inspector', async () => {
    const nav = harness();
    const fetchPreview = vi.fn(async () => { throw new Error('preview unavailable'); });

    const result = await reviewGuardianCycleProtectionMove({
      cycleId: 'cycle-1',
      userAddress: '0x1111111111111111111111111111111111111111',
      signMessage: nav.signMessage,
      navigateToSwap: nav.navigateToSwap,
      openCycleInspector: nav.openCycleInspector,
      fetchPreview,
    });

    expect(result).toBe('inspector');
    expect(nav.openCycleInspector).toHaveBeenCalledWith('cycle-1');
    expect(nav.navigateToSwap).not.toHaveBeenCalled();
  });

  it('missing wallet auth never reaches the preview or Exchange', async () => {
    const nav = harness();
    const fetchPreview = vi.fn(async () => readyPreview);

    const result = await reviewGuardianCycleProtectionMove({
      cycleId: 'cycle-1',
      userAddress: null,
      navigateToSwap: nav.navigateToSwap,
      openCycleInspector: nav.openCycleInspector,
      fetchPreview,
    });

    expect(result).toBe('inspector');
    expect(fetchPreview).not.toHaveBeenCalled();
    expect(nav.navigateToSwap).not.toHaveBeenCalled();
    expect(nav.openCycleInspector).toHaveBeenCalledWith('cycle-1');
  });
});
