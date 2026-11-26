// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindOne = vi.fn();
const mockFindOneAndUpdate = vi.fn();

vi.mock('@/lib/mongodb', () => ({ default: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/PurchaseCycle', () => ({
  PurchaseCycle: {
    findOne: (...args: unknown[]) => mockFindOne(...args),
    findOneAndUpdate: (...args: unknown[]) => mockFindOneAndUpdate(...args),
  },
}));
vi.mock('@/lib/purchase-cycle-serialize', () => ({
  serializePurchaseCycle: (doc: unknown) => doc,
}));
vi.mock('@/lib/require-wallet-auth', () => ({
  requireWalletAuth: vi.fn().mockReturnValue('0xtestwallet'),
}));
vi.mock('@/lib/rate-limit', () => ({
  rateLimit: vi.fn().mockReturnValue({ allowed: true, retryAfterSec: 0 }),
  getClientIp: vi.fn().mockReturnValue('127.0.0.1'),
}));

import handler from '@/pages/api/agent/business/cycles';

type ResMock = {
  statusCode?: number;
  body?: any;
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

function req(body: Record<string, unknown>) {
  return { method: 'POST', headers: {}, body } as never;
}

beforeEach(() => {
  mockFindOne.mockReset();
  mockFindOneAndUpdate.mockReset();
});

describe('/api/agent/business/cycles payment protection bounds', () => {
  it('rejects a create cap that exceeds the payment amount before writing', async () => {
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 5000.01,
    }), res as never);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/no more than targetAmountUsd/);
    expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects fractional-cent payment amounts before writing', async () => {
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 5000.001,
    }), res as never);
    expect(res.statusCode).toBe(400);
    expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects fractional-cent caps instead of silently changing the authority boundary', async () => {
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 2000.001,
    }), res as never);
    expect(res.statusCode).toBe(400);
    expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it('stores an explicit lower cap on create', async () => {
    mockFindOneAndUpdate.mockResolvedValue({ _id: 'cycle1', maxProtectionAmountUsd: 2000 });
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 2000,
    }), res as never);
    expect(res.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        $set: expect.objectContaining({ maxProtectionAmountUsd: 2000 }),
      }),
      expect.anything(),
    );
  });

  it('rejects an update cap that exceeds the next payment amount', async () => {
    mockFindOne.mockReturnValue({ lean: async () => ({ _id: 'cycle1', targetAmountUsd: 5000 }) });
    const res = makeRes();
    await handler(req({
      cycleId: 'cycle1',
      maxProtectionAmountUsd: 5001,
    }), res as never);
    expect(res.statusCode).toBe(400);
    expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it('clamps an existing cap downward when the payment amount is lowered', async () => {
    mockFindOne.mockReturnValue({
      lean: async () => ({ _id: 'cycle1', targetAmountUsd: 5000, maxProtectionAmountUsd: 4000 }),
    });
    mockFindOneAndUpdate.mockResolvedValue({ _id: 'cycle1' });
    const res = makeRes();
    await handler(req({ cycleId: 'cycle1', targetAmountUsd: 3000 }), res as never);
    expect(res.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      expect.anything(),
      { $set: expect.objectContaining({ targetAmountUsd: 3000, maxProtectionAmountUsd: 3000 }) },
      expect.anything(),
    );
  });
  it('upserting a lower payment amount clamps a preserved cap downward', async () => {
    mockFindOneAndUpdate
      .mockResolvedValueOnce({ _id: 'cycle1', targetAmountUsd: 3000, maxProtectionAmountUsd: 4000 })
      .mockResolvedValueOnce({ _id: 'cycle1', targetAmountUsd: 3000, maxProtectionAmountUsd: 3000 });
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 3000,
    }), res as never);
    expect(res.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(mockFindOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty('maxProtectionAmountUsd');
    expect(mockFindOneAndUpdate.mock.calls[1][1].$set).toEqual({ maxProtectionAmountUsd: 3000 });
  });

  it('upserting a higher payment amount does not widen a preserved cap', async () => {
    mockFindOneAndUpdate.mockResolvedValue({ _id: 'cycle1', targetAmountUsd: 5000, maxProtectionAmountUsd: 2000 });
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 5000,
    }), res as never);
    expect(res.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(mockFindOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty('maxProtectionAmountUsd');
  });


  it('clears a payment-specific cap when the update explicitly sends null', async () => {
    mockFindOne.mockReturnValue({
      lean: async () => ({ _id: 'cycle1', targetAmountUsd: 5000, maxProtectionAmountUsd: 2000 }),
    });
    mockFindOneAndUpdate.mockResolvedValue({ _id: 'cycle1', targetAmountUsd: 5000 });
    const res = makeRes();
    await handler(req({ cycleId: 'cycle1', maxProtectionAmountUsd: null }), res as never);
    expect(res.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        $unset: { maxProtectionAmountUsd: '' },
      }),
      expect.anything(),
    );
    expect(mockFindOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty('maxProtectionAmountUsd');
  });

  it('an explicit null cap on upsert means full-payment ceiling rather than a fixed stale amount', async () => {
    mockFindOneAndUpdate.mockResolvedValue({ _id: 'cycle1', targetAmountUsd: 7000 });
    const res = makeRes();
    await handler(req({
      localCurrency: 'KES',
      paymentDate: '2027-01-01',
      targetAmountUsd: 7000,
      maxProtectionAmountUsd: null,
    }), res as never);
    expect(res.statusCode).toBe(200);
    expect(mockFindOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(mockFindOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty('maxProtectionAmountUsd');
    expect(mockFindOneAndUpdate.mock.calls[0][1].$unset).toEqual({ maxProtectionAmountUsd: '' });
  });

});
