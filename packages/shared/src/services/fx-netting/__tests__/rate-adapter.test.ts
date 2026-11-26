import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function usdTable(kes: number, date = '2026-07-14') {
  return {
    ok: true,
    json: async () => ({ date, usd: { kes } }),
  };
}

describe('buildLiveRateProvider cache lifecycle', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-14T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reuses a fresh table but refreshes it for long-running server processes', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(usdTable(129))
      .mockResolvedValueOnce(usdTable(130, '2026-07-15'));
    vi.stubGlobal('fetch', fetchMock);

    const { buildLiveRateProvider } = await import('../rate-adapter');
    const first = await buildLiveRateProvider();
    expect(first.midRate('USD', 'KES')).toBe(129);

    await buildLiveRateProvider();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date('2026-07-14T18:00:01Z'));
    const refreshed = await buildLiveRateProvider();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(refreshed.midRate('USD', 'KES')).toBe(130);
  });

  it('does not memoize a failed fetch forever', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('mirror one down'))
      .mockRejectedValueOnce(new Error('mirror two down'))
      .mockResolvedValueOnce(usdTable(129));
    vi.stubGlobal('fetch', fetchMock);

    const { buildLiveRateProvider } = await import('../rate-adapter');
    await expect(buildLiveRateProvider()).rejects.toThrow(/Failed to fetch live FX rates/);

    const recovered = await buildLiveRateProvider();
    expect(recovered.midRate('USD', 'KES')).toBe(129);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
