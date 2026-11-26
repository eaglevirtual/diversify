import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
    getMentoRoutableAddresses,
    isMentoPair,
    isMentoToken,
    buildMentoSwap,
    quoteMento,
    getMentoRouterAddress,
    isMentoMarketClosedError,
    MENTO_MARKET_CLOSED_MESSAGE,
    sizeMentoInputForOutputCap,
    classifyMentoExecutionError,
    getMentoFxMarketHoursStatus,
} from '../mento-sdk.service';
import { getTokenAddresses } from '../../../config';

/**
 * The routable-set functions run against the REAL SDK cache (sync, no RPC).
 * The async client (Mento.create) is stubbed — routes/quotes/tradability
 * are exercised by callers' integration paths, but buildSwapTransaction's
 * slippage conversion uses a REAL SwapService so the percent unit is
 * verified against SDK math, not a reimplementation.
 */

const CELO = 42220;
const USDM = '0x765DE816845861e75A25fCA122bb6898B8B1282a';
const KESM = '0x456a3D042C0DbD3db53D5489e98dFb038553B0d0';
const CELO_TOKEN = '0x471ece3750da237f93b8e339c536989b8978a438';
const ROUTER = '0x4861840C2EfB2b98312B0aE34d86fD73E8f9B6f6';

const state = vi.hoisted(() => ({
    tradable: true,
    quoteError: null as string | null,
    buildError: null as string | null,
    quoteRateNumerator: 1n,
    quoteRateDenominator: 1n,
    quoteImplementation: null as null | ((amountIn: bigint) => bigint),
    quoteCalls: [] as bigint[],
}));

vi.mock('@mento-protocol/mento-sdk', async (importOriginal) => {
    const actual =
        await importOriginal<typeof import('@mento-protocol/mento-sdk')>();
    // Constants inlined — this factory is hoisted above module consts.
    const ROUTER_ADDR = '0x4861840C2EfB2b98312B0aE34d86fD73E8f9B6f6';
    const USDM_ADDR = '0x765DE816845861e75A25fCA122bb6898B8B1282a';
    // Real SwapService instance — calculateMinAmountOut is pure bigint math.
    const swapService = new actual.SwapService(
        null as never, 42220, null as never, null as never,
    );
    const fakeRoute = {
        id: 'route-1',
        tokens: [],
        path: [{ poolType: 'Virtual', poolAddr: '0x00000000000000000000000000000000000000aa' }],
    };
    const fakeMento = {
        routes: { findRoute: vi.fn(async () => fakeRoute) },
        quotes: {
            getAmountOut: vi.fn(async (_in: string, _out: string, amountIn: bigint) => {
                if (state.quoteError) throw new Error(state.quoteError);
                state.quoteCalls.push(amountIn);
                if (state.quoteImplementation) return state.quoteImplementation(amountIn);
                return (amountIn * state.quoteRateNumerator) / state.quoteRateDenominator;
            }),
        },
        trading: { isRouteTradable: vi.fn(async () => state.tradable) },
        swap: {
            buildSwapTransaction: vi.fn(
                async (
                    _in: string, _out: string, _amountIn: bigint,
                    _recipient: string, _owner: string,
                    options: { slippageTolerance: number; deadline: bigint },
                    route: unknown,
                ) => {
                    if (state.buildError) throw new Error(state.buildError);
                    const expectedAmountOut = 1_000n;
                    // Delegate to the REAL SDK conversion.
                    const amountOutMin = (
                        swapService as unknown as {
                            calculateMinAmountOut: (a: bigint, s: number) => bigint;
                        }
                    ).calculateMinAmountOut(expectedAmountOut, options.slippageTolerance);
                    return {
                        approval: { to: USDM_ADDR, data: '0x095ea7b3', value: '0' },
                        swap: {
                            params: { to: ROUTER_ADDR, data: '0x12b34c', value: '0' },
                            expectedAmountOut,
                            amountOutMin,
                            route,
                        },
                    };
                },
            ),
        },
        getContractAddress: vi.fn(() => ROUTER_ADDR),
    };
    return {
        ...actual,
        Mento: { create: vi.fn(async () => fakeMento) },
    };
});

beforeEach(() => {
    state.tradable = true;
    state.quoteError = null;
    state.buildError = null;
    state.quoteRateNumerator = 1n;
    state.quoteRateDenominator = 1n;
    state.quoteImplementation = null;
    state.quoteCalls = [];
});

describe('getMentoRoutableAddresses / isMentoPair (real SDK cache)', () => {
    const tokens = getTokenAddresses(CELO) as Record<string, string>;
    const bySymbol = (s: string) => tokens[s]!.toLowerCase();

    it('contains USDm and CHFm, not CELO', () => {
        const set = getMentoRoutableAddresses(CELO);
        expect(set.has(bySymbol('USDm'))).toBe(true);
        expect(set.has(bySymbol('CHFm'))).toBe(true);
        expect(set.has(CELO_TOKEN.toLowerCase())).toBe(false);
    });

    it('isMentoPair: true for USDm/KESm, KESm/BRLm, CHFm/USDm, EURm/NGNm', () => {
        expect(isMentoPair(CELO, tokens.USDm, tokens.KESm)).toBe(true);
        expect(isMentoPair(CELO, tokens.KESm, tokens.BRLm)).toBe(true);
        expect(isMentoPair(CELO, tokens.CHFm, tokens.USDm)).toBe(true);
        expect(isMentoPair(CELO, tokens.EURm, tokens.NGNm)).toBe(true);
    });

    it('isMentoPair: false for CELO/KESm and unknown addresses', () => {
        expect(isMentoPair(CELO, CELO_TOKEN, tokens.KESm)).toBe(false);
        expect(isMentoPair(CELO, USDM, '0x' + '00'.repeat(20))).toBe(false);
    });

    it('isMentoToken resolves by symbol through the config map', () => {
        expect(isMentoToken(CELO, 'USDm')).toBe(true);
        expect(isMentoToken(CELO, 'KESm')).toBe(true);
        expect(isMentoToken(CELO, 'CELO')).toBe(false);
    });
});

describe('sizeMentoInputForOutputCap', () => {
    it('reduces input when the live quote can reach the target output inside the authority ceiling', async () => {
        const sized = await sizeMentoInputForOutputCap({
            chainId: CELO,
            tokenIn: KESM,
            tokenOut: USDM,
            maxAmountIn: 1_000n,
            targetAmountOut: 400n,
        });
        expect(sized.amountIn).toBe(400n);
        expect(sized.maxAmountIn).toBe(1_000n);
        expect(sized.expectedAmountOut).toBe(400n);
        expect(sized.targetOutputReachable).toBe(true);
        expect(sized.sizingConstraint).toBe('target-output');
        expect(sized.poolTypes).toEqual(['Virtual']);
        expect(sized.poolAddresses).toEqual(['0x00000000000000000000000000000000000000aa']);
    });

    it('keeps the authority ceiling when the live quote cannot reach the target output', async () => {
        state.quoteRateNumerator = 1n;
        state.quoteRateDenominator = 2n;
        const sized = await sizeMentoInputForOutputCap({
            chainId: CELO,
            tokenIn: KESM,
            tokenOut: USDM,
            maxAmountIn: 1_000n,
            targetAmountOut: 600n,
        });
        expect(sized.amountIn).toBe(1_000n);
        expect(sized.expectedAmountOut).toBe(500n);
        expect(sized.expectedAmountOutAtMaxInput).toBe(500n);
        expect(sized.targetOutputReachable).toBe(false);
        expect(sized.sizingConstraint).toBe('input-authority');
    });

    it('verifies the linear estimate and backs off when integer rounding would exceed the target output', async () => {
        state.quoteImplementation = (amountIn) => amountIn + (amountIn === 400n ? 1n : 0n);
        const sized = await sizeMentoInputForOutputCap({
            chainId: CELO,
            tokenIn: KESM,
            tokenOut: USDM,
            maxAmountIn: 1_000n,
            targetAmountOut: 400n,
        });
        expect(sized.amountIn).toBe(399n);
        expect(sized.expectedAmountOut).toBe(399n);
        expect(state.quoteCalls).toContain(400n);
        expect(state.quoteCalls).toContain(399n);
    });

    it('fails closed when the live quote returns zero output for a positive authority ceiling', async () => {
        state.quoteImplementation = () => 0n;
        await expect(sizeMentoInputForOutputCap({
            chainId: CELO,
            tokenIn: KESM,
            tokenOut: USDM,
            maxAmountIn: 1_000n,
            targetAmountOut: 400n,
        })).rejects.toThrow('zero output');
    });

    it('fails closed when the route is paused before quoting', async () => {
        state.tradable = false;
        await expect(sizeMentoInputForOutputCap({
            chainId: CELO,
            tokenIn: KESM,
            tokenOut: USDM,
            maxAmountIn: 1_000n,
            targetAmountOut: 400n,
        })).rejects.toThrow('trading is currently paused');
        expect(state.quoteCalls).toEqual([]);
    });
});

describe('Mento execution blocker + market-hours classification', () => {
    it('classifies route failures into stable blockers', () => {
        expect(classifyMentoExecutionError(new Error('Mento FX market is closed — quotes resume when FX markets reopen.'))).toBe('market-closed');
        expect(classifyMentoExecutionError(new Error('Mento trading is currently paused for x/y'))).toBe('trading-paused');
        const missing = new Error('No route found for tokens x and y. They may not have a tradable path.');
        missing.name = 'RouteNotFoundError';
        expect(classifyMentoExecutionError(missing)).toBe('route-missing');
        expect(classifyMentoExecutionError(new Error('rpc down'))).toBe('quote-unavailable');
    });

    it('reports the documented weekend closure and next opening minute', () => {
        const status = getMentoFxMarketHoursStatus(new Date('2026-11-28T12:34:00Z'));
        expect(status).toEqual({
            status: 'closed',
            reason: 'weekend',
            reopensAt: '2026-11-29T23:00:00.000Z',
        });
    });

    it('is open before the Friday close and closed exactly at 21:00 UTC', () => {
        expect(getMentoFxMarketHoursStatus(new Date('2026-11-27T20:59:00Z')).status).toBe('open');
        expect(getMentoFxMarketHoursStatus(new Date('2026-11-27T21:00:00Z')).status).toBe('closed');
    });

    it('composes holiday closure with the following weekend instead of promising a false reopening', () => {
        const status = getMentoFxMarketHoursStatus(new Date('2026-12-25T12:00:00Z'));
        expect(status.status).toBe('closed');
        expect(status.reason).toBe('holiday');
        expect(status.reopensAt).toBe('2026-12-27T23:00:00.000Z');
    });

    it('classifies the documented holiday-eve close without treating it as an execution oracle', () => {
        expect(getMentoFxMarketHoursStatus(new Date('2026-12-24T21:59:00Z')).status).toBe('open');
        const status = getMentoFxMarketHoursStatus(new Date('2026-12-24T22:00:00Z'));
        expect(status.status).toBe('closed');
        expect(status.reason).toBe('holiday-eve');
        expect(status.reopensAt).toBe('2026-12-27T23:00:00.000Z');
    });
});

describe('buildMentoSwap', () => {
    it('passes slippagePercent through as the SDK percent unit — 0.5% of 1000 => 995', async () => {
        const built = await buildMentoSwap({
            chainId: CELO,
            tokenIn: USDM,
            tokenOut: KESM,
            amountIn: 100n,
            recipient: '0x0000000000000000000000000000000000000001',
            owner: '0x0000000000000000000000000000000000000001',
            slippagePercent: 0.5,
        });
        // Real SDK math: 1000 * (10000 - 50) / 10000 = 995
        expect(built.amountOutMin).toBe(995n);
        expect(built.swap.to).toBe(ROUTER);
        expect(built.spender).toBe(ROUTER);
        expect(built.approval?.to).toBe(USDM);
    });

    it('throws the paused error when the route circuit breaker is active', async () => {
        state.tradable = false;
        await expect(
            buildMentoSwap({
                chainId: CELO,
                tokenIn: USDM,
                tokenOut: KESM,
                amountIn: 100n,
                recipient: '0x0000000000000000000000000000000000000001',
                owner: '0x0000000000000000000000000000000000000001',
                slippagePercent: 1,
            }),
        ).rejects.toThrow('trading is currently paused');
    });
});

describe('market-closed classification', () => {
    it('detects both raw failure shapes, case-insensitively', () => {
        expect(
            isMentoMarketClosedError(
                'FX market is currently closed. Swap quotes are unavailable until the market reopens.'
            )
        ).toBe(true);
        expect(isMentoMarketClosedError('execution reverted: NO VALID MEDIAN')).toBe(true);
        expect(isMentoMarketClosedError('Mento FX market is closed — quotes resume when FX markets reopen.')).toBe(true);
        expect(isMentoMarketClosedError('No Uniswap V3 pool found')).toBe(false);
        expect(isMentoMarketClosedError(undefined)).toBe(false);
    });

    it('quoteMento rethrows the stable market-closed message for both raw shapes', async () => {
        for (const raw of [
            'FX market is currently closed. Swap quotes are unavailable until the market reopens.',
            'execution reverted: no valid median',
        ]) {
            state.quoteError = raw;
            await expect(quoteMento(CELO, USDM, KESM, 100n)).rejects.toThrow(
                MENTO_MARKET_CLOSED_MESSAGE
            );
        }
    });

    it('buildMentoSwap rethrows the stable market-closed message on an oracle revert', async () => {
        state.buildError = 'execution reverted: no valid median';
        await expect(
            buildMentoSwap({
                chainId: CELO,
                tokenIn: USDM,
                tokenOut: KESM,
                amountIn: 100n,
                recipient: '0x0000000000000000000000000000000000000001',
                owner: '0x0000000000000000000000000000000000000001',
                slippagePercent: 1,
            })
        ).rejects.toThrow(MENTO_MARKET_CLOSED_MESSAGE);
    });

    it('non-market errors pass through unchanged', async () => {
        state.quoteError = 'Not enough liquidity';
        await expect(quoteMento(CELO, USDM, KESM, 100n)).rejects.toThrow(
            'Not enough liquidity'
        );
    });
});

describe('getMentoRouterAddress', () => {
    it('returns the v3 Router on Celo mainnet', () => {
        expect(getMentoRouterAddress(CELO)).toBe(ROUTER);
    });
});
