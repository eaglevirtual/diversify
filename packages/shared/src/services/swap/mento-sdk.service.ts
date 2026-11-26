/**
 * Mento SDK Service
 * The single integration point for Mento Protocol v3 — routes, quotes,
 * and swap calldata all go through @mento-protocol/mento-sdk here.
 * Swaps target the Mento Router (not the legacy Broker); multi-hop
 * routes execute in ONE transaction.
 */

import { Mento, getCachedRoutes, getContractAddress } from '@mento-protocol/mento-sdk';
import type { Route } from '@mento-protocol/mento-sdk';
import { NETWORKS, getTokenAddresses } from '../../config';
import { ChainDetectionService } from './chain-detection.service';

export interface MentoCallParams {
    to: string;
    data: string;
    value: string;
}

export interface MentoQuote {
    amountOut: bigint;
    hops: number;
    costPercent: number | null;
}

export interface MentoRouteEvidence {
    hops: number;
    poolTypes: string[];
    poolAddresses: string[];
    costPercent: number | null;
}

/**
 * Quote-sized execution input. `maxAmountIn` is the hard authority ceiling
 * derived independently (payment cap × verified fiat rate); the returned
 * `amountIn` never exceeds it. When the live route can reach the target
 * output inside that ceiling, `sizingConstraint` is `target-output` and the
 * input is reduced so the quoted output does not exceed the target. When the
 * pool quote is worse than the authority-sizing rate, `sizingConstraint` is
 * `input-authority` and the quote evidence records partial expected coverage.
 */
export interface MentoSizedExecutionQuote extends MentoRouteEvidence {
    amountIn: bigint;
    maxAmountIn: bigint;
    targetAmountOut: bigint;
    expectedAmountOut: bigint;
    expectedAmountOutAtMaxInput: bigint;
    targetOutputReachable: boolean;
    sizingConstraint: 'target-output' | 'input-authority';
}

export interface MentoBuiltSwap {
    approval: MentoCallParams | null;
    swap: MentoCallParams;
    expectedAmountOut: bigint;
    amountOutMin: bigint;
    hops: number;
    spender: string;
    route: Route;
}

/**
 * Stable market-closed message — FPMM pools revert with "FX market is
 * currently closed" and oracle-priced regional pools (KESm, BRLm, NGNm…)
 * revert with "no valid median" when the FX feeds stop reporting. Both are
 * expected weekend/holiday behaviour, so callers get one stable string to
 * classify instead of matching revert text. No reopening time is promised.
 */
export const MENTO_MARKET_CLOSED_MESSAGE =
    'Mento FX market is closed — quotes resume when FX markets reopen.';

export function isMentoMarketClosedError(
    message: string | undefined | null
): boolean {
    if (!message) return false;
    const m = message.toLowerCase();
    return (
        m.includes('fx market is currently closed') ||
        m.includes('no valid median') ||
        m === MENTO_MARKET_CLOSED_MESSAGE.toLowerCase()
    );
}

/**
 * Coarse execution blockers surfaces can render without exposing raw RPC
 * revert text. `market-closed` is the expected weekend/holiday oracle state;
 * `trading-paused` means the SDK's route/breaker check rejected the route;
 * everything else is a quote availability failure and must fail closed.
 */
export type MentoExecutionBlocker =
    | 'market-closed'
    | 'trading-paused'
    | 'route-missing'
    | 'quote-unavailable';

export function classifyMentoExecutionError(error: unknown): MentoExecutionBlocker {
    const message = error instanceof Error ? error.message : String(error);
    const lower = message.toLowerCase();
    const name = error instanceof Error ? error.name : '';
    if (isMentoMarketClosedError(message)) return 'market-closed';
    if (lower.includes('trading is currently paused')) return 'trading-paused';
    if (name === 'RouteNotFoundError' || lower.includes('no route found for tokens')) return 'route-missing';
    return 'quote-unavailable';
}

export function describeMentoExecutionBlocker(blocker: MentoExecutionBlocker): string {
    switch (blocker) {
        case 'market-closed':
            return MENTO_MARKET_CLOSED_MESSAGE;
        case 'trading-paused':
            return 'Mento trading is paused for this route by its circuit breaker or trading limit';
        case 'route-missing':
            return 'No executable Mento route exists for this pair';
        case 'quote-unavailable':
            return 'No live executable Mento quote is available';
    }
}

export interface MentoFxMarketHoursStatus {
    status: 'open' | 'closed';
    reason: 'open' | 'weekend' | 'holiday' | 'holiday-eve';
    /** ISO timestamp when the documented schedule next opens; only present when closed. */
    reopensAt?: string;
}

function utcParts(now: Date): { day: number; month: number; date: number; minutes: number } {
    return {
        day: now.getUTCDay(),
        month: now.getUTCMonth() + 1,
        date: now.getUTCDate(),
        minutes: now.getUTCHours() * 60 + now.getUTCMinutes(),
    };
}

function mentoFxClosedReasonAt(now: Date): 'weekend' | 'holiday' | 'holiday-eve' | null {
    const { day, month, date, minutes } = utcParts(now);
    // Documented MarketHoursBreaker schedule: Friday 21:00 UTC through
    // Sunday 23:00 UTC; Dec 25/Jan 1; after 22:00 UTC on Dec 24/31.
    if ((month === 12 && date === 25) || (month === 1 && date === 1)) return 'holiday';
    if (month === 12 && (date === 24 || date === 31) && minutes >= 22 * 60) return 'holiday-eve';
    if (day === 5 && minutes >= 21 * 60) return 'weekend';
    if (day === 6) return 'weekend';
    if (day === 0 && minutes < 23 * 60) return 'weekend';
    return null;
}

/**
 * Documented FX market-hours schedule. This is UX/evidence metadata, not an
 * execution oracle: execution must still use the live quote/tradability check
 * because oracle staleness, breakers, and trading limits can close a route
 * while the schedule says open. The reopening scan is minute-resolution and
 * bounded, so it is cheap enough for API use.
 */
export function getMentoFxMarketHoursStatus(now: Date = new Date()): MentoFxMarketHoursStatus {
    const reason = mentoFxClosedReasonAt(now);
    if (!reason) return { status: 'open', reason: 'open' };

    // Scan forward in 15-minute steps, then binary-search minute resolution
    // between the closed minute containing `now` and the first sampled open
    // minute. Walking backwards minute-by-minute would find the start of a
    // continuous closure (for example holiday-eve flowing into a weekend), not
    // its reopening boundary.
    let cursor = new Date(now.getTime());
    for (let i = 0; i < 10 * 24 * 4; i++) {
        cursor = new Date(cursor.getTime() + 15 * 60_000);
        if (!mentoFxClosedReasonAt(cursor)) {
            const minuteMs = 60_000;
            let closedMinute = Math.floor(now.getTime() / minuteMs);
            let openMinute = Math.floor(cursor.getTime() / minuteMs);
            while (openMinute - closedMinute > 1) {
                const mid = Math.floor((closedMinute + openMinute) / 2);
                if (mentoFxClosedReasonAt(new Date(mid * minuteMs))) {
                    closedMinute = mid;
                } else {
                    openMinute = mid;
                }
            }
            return {
                status: 'closed',
                reason,
                reopensAt: new Date(openMinute * minuteMs).toISOString(),
            };
        }
    }
    return { status: 'closed', reason };
}

function rethrowMarketClosed(error: unknown): never {
    const message = error instanceof Error ? error.message : String(error);
    if (isMentoMarketClosedError(message)) {
        throw new Error(MENTO_MARKET_CLOSED_MESSAGE);
    }
    throw error;
}

const mentoCache = new Map<number, Promise<Mento>>();

function rpcUrlFor(chainId: number): string {
    if (chainId === NETWORKS.CELO_MAINNET.chainId) return NETWORKS.CELO_MAINNET.rpcUrl;
    if (chainId === NETWORKS.CELO_SEPOLIA.chainId) return NETWORKS.CELO_SEPOLIA.rpcUrl;
    throw new Error(`Mento SDK is only configured for Celo chains, got ${chainId}`);
}

/**
 * Mento client, memoized per chain. The SDK's ESM build uses extensionless
 * imports, so callers in plain-ESM contexts must require() the CJS build —
 * everywhere else (Next, vitest, tsx) a normal import resolves.
 */
export function getMento(chainId: number): Promise<Mento> {
    if (!ChainDetectionService.isCelo(chainId)) {
        return Promise.reject(
            new Error(`Mento is only available on Celo chains, got ${chainId}`)
        );
    }
    let pending = mentoCache.get(chainId);
    if (!pending) {
        pending = Mento.create(chainId, rpcUrlFor(chainId));
        mentoCache.set(chainId, pending);
    }
    return pending;
}

/**
 * Token addresses the Mento v3 route graph covers on this chain —
 * from the SDK's cached route set (identical to the on-chain set for
 * Celo mainnet). Lowercased; always compare by address, never symbol
 * (route tokens report e.g. 'USD₮' for USDT).
 */
export function getMentoRoutableAddresses(chainId: number): Set<string> {
    const set = new Set<string>();
    for (const route of getCachedRoutes(chainId)) {
        for (const token of route.tokens) {
            set.add(token.address.toLowerCase());
        }
        for (const hop of route.path) {
            // Intermediate tokens only appear on the pool path, not on
            // route.tokens (the two endpoints).
            if (hop.token0) set.add(hop.token0.toLowerCase());
            if (hop.token1) set.add(hop.token1.toLowerCase());
        }
    }
    return set;
}

/**
 * True iff a cached Mento route connects exactly these two token
 * addresses (order-independent). Address-keyed — never match symbols.
 */
export function isMentoPair(chainId: number, tokenInAddr: string, tokenOutAddr: string): boolean {
    const a = tokenInAddr.toLowerCase();
    const b = tokenOutAddr.toLowerCase();
    return getCachedRoutes(chainId).some((route) => {
        const endpoints = route.tokens.map((t) => t.address.toLowerCase());
        return endpoints.includes(a) && endpoints.includes(b);
    });
}

/**
 * Symbol-level convenience: resolves through the app's token map.
 */
export function isMentoToken(chainId: number, symbol: string): boolean {
    const tokens = getTokenAddresses(chainId);
    const address = tokens[symbol as keyof typeof tokens];
    if (!address) return false;
    return getMentoRoutableAddresses(chainId).has(address.toLowerCase());
}

export async function findMentoRoute(
    chainId: number,
    tokenInAddr: string,
    tokenOutAddr: string
): Promise<Route> {
    const mento = await getMento(chainId);
    return mento.routes.findRoute(tokenInAddr, tokenOutAddr);
}

function cachedRouteCostPercent(chainId: number, tokenInAddr: string, tokenOutAddr: string, hops: number): number | null {
    const a = tokenInAddr.toLowerCase();
    const b = tokenOutAddr.toLowerCase();
    const cached = getCachedRoutes(chainId).find((r) => {
        const endpoints = r.tokens.map((t) => t.address.toLowerCase());
        return endpoints.includes(a) && endpoints.includes(b) && r.path.length === hops;
    });
    return cached?.costData?.totalCostPercent ?? null;
}

function routeEvidence(chainId: number, tokenInAddr: string, tokenOutAddr: string, route: Route): MentoRouteEvidence {
    return {
        hops: route.path.length,
        poolTypes: route.path.map((pool) => pool.poolType),
        poolAddresses: route.path.map((pool) => pool.poolAddr),
        costPercent: cachedRouteCostPercent(chainId, tokenInAddr, tokenOutAddr, route.path.length),
    };
}

/**
 * Size an input against a live Mento quote without exceeding either authority
 * or the target output amount.
 *
 * Mento FPMM and legacy Virtual pools are oracle-priced: output is linear in
 * input for a successful quote, apart from integer rounding. The SDK v3.4.0
 * exposes getAmountOut but not getAmountIn, so this uses the linear estimate
 * from the capped-input quote and verifies it with at most a few additional
 * bounded quote calls. Verification is authoritative; the linear estimate is
 * only an efficiency optimization.
 */
export async function sizeMentoInputForOutputCap(args: {
    chainId: number;
    tokenIn: string;
    tokenOut: string;
    maxAmountIn: bigint;
    targetAmountOut: bigint;
}): Promise<MentoSizedExecutionQuote> {
    const { chainId, tokenIn, tokenOut, maxAmountIn, targetAmountOut } = args;
    if (maxAmountIn <= 0n) throw new Error('Cannot size a Mento execution without a positive input authority ceiling');
    if (targetAmountOut <= 0n) throw new Error('Cannot size a Mento execution without a positive target output');

    const mento = await getMento(chainId);
    try {
        const route = await mento.routes.findRoute(tokenIn, tokenOut);
        const tradable = await mento.trading.isRouteTradable(route);
        if (!tradable) {
            throw new Error(`Mento trading is currently paused for ${tokenIn}/${tokenOut}`);
        }

        const quote = (amountIn: bigint) => mento.quotes.getAmountOut(tokenIn, tokenOut, amountIn, route);
        const expectedAtMaxInput = await quote(maxAmountIn);
        if (expectedAtMaxInput <= 0n) {
            throw new Error('Live Mento quote returned zero output for the positive authority ceiling');
        }

        let amountIn = maxAmountIn;
        let expectedAmountOut = expectedAtMaxInput;
        const targetOutputReachable = expectedAtMaxInput >= targetAmountOut;

        if (targetOutputReachable) {
            // Initial linear estimate. Integer division is only a starting
            // point; the loop below verifies the real router quote and backs
            // off whenever rounding would exceed the target output.
            let estimate = (targetAmountOut * maxAmountIn) / expectedAtMaxInput;
            if (estimate < 1n) estimate = 1n;
            if (estimate > maxAmountIn) estimate = maxAmountIn;
            let estimatedOut = await quote(estimate);

            for (let i = 0; estimatedOut > targetAmountOut && i < 8; i++) {
                if (estimate === 1n) break;
                let next = (estimate * targetAmountOut) / estimatedOut;
                if (next >= estimate) next = estimate - 1n;
                if (next < 1n) next = 1n;
                estimate = next;
                estimatedOut = await quote(estimate);
            }

            if (estimatedOut > targetAmountOut) {
                throw new Error('Could not size the Mento input without exceeding the target output');
            }
            if (estimatedOut <= 0n) {
                throw new Error('Could not size the Mento input to a positive quoted output');
            }
            amountIn = estimate;
            expectedAmountOut = estimatedOut;
        }

        return {
            amountIn,
            maxAmountIn,
            targetAmountOut,
            expectedAmountOut,
            expectedAmountOutAtMaxInput: expectedAtMaxInput,
            targetOutputReachable,
            sizingConstraint: targetOutputReachable ? 'target-output' : 'input-authority',
            ...routeEvidence(chainId, tokenIn, tokenOut, route),
        };
    } catch (error) {
        rethrowMarketClosed(error);
    }
}

/**
 * Quote a swap. costPercent comes from the cached route's costData when
 * the matched route carries it (0.3 = 0.3% total route cost).
 */
export async function quoteMento(
    chainId: number,
    tokenInAddr: string,
    tokenOutAddr: string,
    amountIn: bigint
): Promise<MentoQuote> {
    const mento = await getMento(chainId);
    let route: Route;
    let amountOut: bigint;
    try {
        route = await mento.routes.findRoute(tokenInAddr, tokenOutAddr);
        amountOut = await mento.quotes.getAmountOut(tokenInAddr, tokenOutAddr, amountIn, route);
    } catch (error) {
        rethrowMarketClosed(error);
    }

    return {
        amountOut,
        hops: route.path.length,
        costPercent: cachedRouteCostPercent(chainId, tokenInAddr, tokenOutAddr, route.path.length),
    };
}

/**
 * Build the approval (if the SDK finds the Router under-allowed) + swap
 * calldata. slippagePercent is a PERCENT (0.5 = 0.5%) — the same unit
 * TX_CONFIG and the SDK both use, so it passes straight through.
 * Throws when the route's circuit breaker is active.
 */
export async function buildMentoSwap(args: {
    chainId: number;
    tokenIn: string;
    tokenOut: string;
    amountIn: bigint;
    recipient: string;
    owner: string;
    slippagePercent: number;
    deadlineSeconds?: number;
}): Promise<MentoBuiltSwap> {
    const {
        chainId,
        tokenIn,
        tokenOut,
        amountIn,
        recipient,
        owner,
        slippagePercent,
        deadlineSeconds = 1200,
    } = args;

    const mento = await getMento(chainId);
    try {
        const route = await mento.routes.findRoute(tokenIn, tokenOut);

        const tradable = await mento.trading.isRouteTradable(route);
        if (!tradable) {
            throw new Error(`Mento trading is currently paused for ${tokenIn}/${tokenOut}`);
        }

        const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineSeconds);
        const built = await mento.swap.buildSwapTransaction(
            tokenIn,
            tokenOut,
            amountIn,
            recipient,
            owner,
            { slippageTolerance: slippagePercent, deadline },
            route
        );

        const spender = mento.getContractAddress('Router');

        return {
            approval: built.approval
                ? { to: built.approval.to, data: built.approval.data, value: built.approval.value }
                : null,
            swap: {
                to: built.swap.params.to,
                data: built.swap.params.data,
                value: built.swap.params.value,
            },
            expectedAmountOut: built.swap.expectedAmountOut,
            amountOutMin: built.swap.amountOutMin,
            hops: route.path.length,
            spender,
            route,
        };
    } catch (error) {
        rethrowMarketClosed(error);
    }
}

/** The Mento v3 Router this chain's swaps approve and call. */
export function getMentoRouterAddress(chainId: number): string {
    return getContractAddress(chainId, 'Router');
}
