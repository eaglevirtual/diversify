// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindOne = vi.fn();
const mockRequireWalletAuth = vi.fn();
const mockBuildPreview = vi.fn();

vi.mock('@/lib/mongodb', () => ({ default: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/PurchaseCycle', () => ({
  PurchaseCycle: {
    findOne: (...args: unknown[]) => mockFindOne(...args),
  },
}));
vi.mock('@/lib/require-wallet-auth', () => ({
  requireWalletAuth: (...args: unknown[]) => mockRequireWalletAuth(...args),
}));
vi.mock('@/lib/rate-limit', () => ({
  rateLimit: vi.fn().mockReturnValue({ allowed: true, retryAfterSec: 0 }),
  getClientIp: vi.fn().mockReturnValue('127.0.0.1'),
}));
vi.mock('@/lib/guardian/cycle-protection-preview', () => ({
  buildCycleProtectionPreview: (...args: unknown[]) => mockBuildPreview(...args),
}));

import handler from '@/pages/api/agent/business/cycle-protection-preview';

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

function req(body: Record<string, unknown>, method = 'POST') {
  return { method, headers: {}, body } as never;
}

const CYCLE_ID = '0123456789abcdef01234567';
const USER = '0x1111111111111111111111111111111111111111';

beforeEach(() => {
  mockFindOne.mockReset();
  mockRequireWalletAuth.mockReset();
  mockBuildPreview.mockReset();
  mockRequireWalletAuth.mockReturnValue(USER);
});

describe('/api/agent/business/cycle-protection-preview', () => {
  it('requires POST, wallet auth, and a well-formed cycle id', async () => {
    const getRes = makeRes();
    await handler(req({ cycleId: CYCLE_ID }, 'GET'), getRes as never);
    expect(getRes.statusCode).toBe(405);

    mockRequireWalletAuth.mockReturnValue(null);
    const authRes = makeRes();
    await handler(req({ cycleId: CYCLE_ID }), authRes as never);
    expect(authRes.statusCode).toBe(401);

    mockRequireWalletAuth.mockReturnValue(USER);
    const idRes = makeRes();
    await handler(req({ cycleId: 'not-a-cycle-id' }), idRes as never);
    expect(idRes.statusCode).toBe(400);
    expect(mockFindOne).not.toHaveBeenCalled();
  });

  it('loads only the authenticated user’s cycle and returns its read-only preview', async () => {
    const cycle = { _id: CYCLE_ID, userAddress: USER, localCurrency: 'KES' };
    mockFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(cycle) });
    const preview = { status: 'blocked', cycleId: CYCLE_ID, blocked: { code: 'market-closed' } };
    mockBuildPreview.mockResolvedValue(preview);

    const res = makeRes();
    await handler(req({ cycleId: CYCLE_ID }), res as never);

    expect(mockFindOne).toHaveBeenCalledWith({ _id: CYCLE_ID, userAddress: USER });
    expect(mockBuildPreview).toHaveBeenCalledWith(cycle, USER);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ preview });
  });

  it('another user’s cycle id is indistinguishable from missing', async () => {
    mockFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });
    const res = makeRes();
    await handler(req({ cycleId: CYCLE_ID }), res as never);
    expect(res.statusCode).toBe(404);
    expect(mockBuildPreview).not.toHaveBeenCalled();
  });

  it('unexpected preview failures are generic upstream errors rather than leaking route/RPC detail', async () => {
    mockFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue({ _id: CYCLE_ID, userAddress: USER }) });
    mockBuildPreview.mockRejectedValue(new Error('raw rpc revert detail'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = makeRes();
    await handler(req({ cycleId: CYCLE_ID }), res as never);
    expect(res.statusCode).toBe(502);
    expect(res.body.error).toBe('Live protection preview unavailable');
    errorSpy.mockRestore();
  });
});
