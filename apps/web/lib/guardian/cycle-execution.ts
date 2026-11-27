/**
 * Phase 5: Cycle-Aware Guardian Auto-Execution Helpers
 *
 * Pure domain logic + data loading for `CYCLE_PROTECTION` proposals queued by
 * `lib/guardian/cycle-monitor-run.ts`. The main `pages/api/agent/guardian-loop.ts`
 * cron reuses these helpers to decide whether a queued CYCLE_PROTECTION item
 * can be auto-executed (vs. left as advisory for manual review).
 *
 * Splitting from the cron handler mirrors the existing sibling
 * `lib/guardian/cycle-monitor-run.ts` and isolates the cycle-business rules
 * from the side-effectful Next.js API controller — keeps the financial
 * business logic testable without spinning up the cron runtime.
 */

import { PurchaseCycle } from '@/models/PurchaseCycle';
import { CELO_TOKEN_ADDRESSES, CELO_TOKEN_ADDRESS_BY_SYMBOL } from '@diversifi/shared/src/config/celo-tokens';
import {
  formatUsdAmount,
  resolvePaymentProtectionBound,
} from '@diversifi/shared/src/services/fx-drag/payment-protection';
import {
  amountInBaseUnitsForUsdCap,
  getLocalStableConversion,
  type LocalStableConversion,
} from '@diversifi/shared/src/services/fx-drag/local-stable-conversion';
import {
  classifyMentoExecutionError,
  describeMentoExecutionBlocker,
  getMentoFxMarketHoursStatus,
  sizeMentoInputForOutputCap,
} from '@diversifi/shared/src/services/swap/mento-sdk.service';

/** Maximum days-before-payment the Guardian will auto-execute a cycle. */
export const CYCLE_AUTO_EXECUTION_WINDOW_DAYS = 14;

/**
 * Fail-closed execution rail: auto-execution only supports Celo permissions,
 * and only for cycles whose local currency maps to a Mento local stable the
 * vault verifiably holds. The protection trade converts that local stable to
 * cUSD (the deepest Mento USD pair) — everything else stays advisory-only
 * until a verified rail exists, rather than guessing at an ambiguous swap.
 */
const CELO_MAINNET_CHAIN_ID = 42220;
const CYCLE_INPUT_TOKEN_BY_CURRENCY: Record<string, string> = {
  KES: 'KESm',
  COP: 'COPm',
  PHP: 'PHPm',
  BRL: 'cREAL',
};

/** Mento local-stable input asset for a supported payment currency, if one exists. */
export function cycleProtectionInputTokenForCurrency(currency: string | null | undefined): string | null {
  return CYCLE_INPUT_TOKEN_BY_CURRENCY[(currency || '').toUpperCase().trim()] ?? null;
}

export interface CycleVaultAllocation {
  token: string;
  /** Raw ERC-20 base units held by the user's wallet/vault snapshot. */
  amount: string;
  valueUSD: number;
  chainId: number;
}

export interface CycleMentoExecutionQuote {
  /** Final quote-sized input, always <= maxAmountIn. */
  amountIn: string;
  /** Independent authority ceiling derived from payment cap × verified fiat rate. */
  maxAmountIn: string;
  /** Protected USDm output ceiling in base units. */
  targetAmountOut: string;
  /** Live quoted output for amountIn. */
  expectedAmountOut: string;
  /** Live quoted output if the full authority ceiling were spent. */
  expectedAmountOutAtMaxInput: string;
  targetOutputReachable: boolean;
  sizingConstraint: 'target-output' | 'input-authority';
  hops: number;
  poolTypes: string[];
  poolAddresses: string[];
  costPercent: number | null;
}

export interface CycleExecutionPlan {
  chainId: number;
  /** Capped payment-protection amount in USD notional. */
  amountUsd: number;
  /** Exact token-denominated input. Before quote sizing this is the fiat-derived authority ceiling; after `loadCycleForExecution` succeeds it is the live-quote-sized input. */
  amountIn: string;
  conversion: LocalStableConversion;
  tokenIn: string;
  tokenInAddress: string;
  tokenOut: 'cUSD';
  tokenOutAddress: string;
  /** Live Mento route/quote evidence. Present only after the async execution boundary validates tradability. */
  executionQuote?: CycleMentoExecutionQuote;
}

/** Exact raw balance for the cycle input token in a vault allocation snapshot. */
export function cycleProtectionAllocationBalance(
  allocations: CycleVaultAllocation[] | null | undefined,
  tokenIn: string,
): bigint | null {
  const allocation = allocations?.find(
    (item) => item.chainId === CELO_MAINNET_CHAIN_ID && item.token.toLowerCase() === tokenIn.toLowerCase(),
  );
  try {
    return allocation?.amount ? BigInt(allocation.amount) : null;
  } catch {
    return null;
  }
}

export function deriveCycleExecutionPlan(args: {
  localCurrency: string | null | undefined;
  targetAmountUsd: number;
  maxProtectionAmountUsd?: number | null;
  conversion?: LocalStableConversion | null;
  permissionChainId: number | null | undefined;
}): { kind: 'ready'; plan: CycleExecutionPlan } | { kind: 'unsupported'; reason: string } {
  if (args.permissionChainId !== CELO_MAINNET_CHAIN_ID) {
    return { kind: 'unsupported', reason: 'Cycle auto-execution currently supports Celo permissions only' };
  }

  const localCurrency = (args.localCurrency || '').toUpperCase().trim();
  const tokenIn = CYCLE_INPUT_TOKEN_BY_CURRENCY[localCurrency];
  if (!tokenIn) {
    return { kind: 'unsupported', reason: `${localCurrency || 'Unknown'} cycle protection is advisory-only until a verified execution rail is available` };
  }

  const tokenInAddress = CELO_TOKEN_ADDRESS_BY_SYMBOL[tokenIn];
  const tokenOutAddress = CELO_TOKEN_ADDRESS_BY_SYMBOL.cUSD;
  const tokenInMeta = CELO_TOKEN_ADDRESSES[tokenIn];
  if (!tokenInAddress || !tokenOutAddress || !tokenInMeta) {
    return { kind: 'unsupported', reason: `No verified Celo token addresses for ${tokenIn} → cUSD` };
  }

  if (!args.conversion || args.conversion.currency !== localCurrency) {
    return {
      kind: 'unsupported',
      reason: `No fresh verifiable ${localCurrency}/USD rate — cycle protection is advisory-only`,
    };
  }

  let protectionAmountUsd: number;
  try {
    protectionAmountUsd = resolvePaymentProtectionBound({
      targetAmountUsd: args.targetAmountUsd,
      maxProtectionAmountUsd: args.maxProtectionAmountUsd,
    }).effectiveProtectionAmountUsd;
  } catch (err) {
    return {
      kind: 'unsupported',
      reason: err instanceof Error ? err.message : 'Invalid payment protection bound',
    };
  }

  const amountIn = amountInBaseUnitsForUsdCap({
    usdCap: protectionAmountUsd,
    localPerUsd: args.conversion.localPerUsd,
    decimals: tokenInMeta.decimals,
  });
  if (!amountIn) {
    return { kind: 'unsupported', reason: `Could not convert the capped USD amount into ${tokenIn} without rounding authority upward` };
  }

  return {
    kind: 'ready',
    plan: {
      chainId: CELO_MAINNET_CHAIN_ID,
      amountUsd: protectionAmountUsd,
      amountIn,
      conversion: args.conversion,
      tokenIn,
      tokenInAddress,
      tokenOut: 'cUSD',
      tokenOutAddress,
    },
  };
}

/** Cycle-aware execution context: drives re-projection + ledger routing. */
export interface CycleExecutionContext {
  cycle: {
    _id: string;
    userAddress: string;
    localCurrency: string;
    targetCurrency: string;
    targetAmountUsd: number;
    paymentDateIso: string;
  };
  targetToken: string;
  /** Effective capped amount this execution may use. */
  protectionAmountUsd: number;
  executionPlan: CycleExecutionPlan;
  /** Cycle-specific on-chain reasoning copy (logged on the ledger hash). */
  reasoning: string;
  /** Integer days until payment date (negative if past). */
  daysUntil: number;
}

/** Floor a USD amount into base units of an 18/6/… decimal USD-pegged token. */
function usdToTokenBaseUnitsFloor(amountUsd: number, decimals: number): bigint | null {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || !Number.isSafeInteger(decimals) || decimals < 0 || decimals > 30) return null;
  const microUsd = BigInt(Math.floor(amountUsd * 1_000_000));
  if (microUsd <= 0n) return null;
  if (decimals >= 6) return microUsd * 10n ** BigInt(decimals - 6);
  return microUsd / 10n ** BigInt(6 - decimals);
}

function baseUnitsToDisplayAmount(raw: string, decimals: number): string {
  try {
    const amount = BigInt(raw);
    const base = 10n ** BigInt(decimals);
    const whole = Number(amount / base);
    const fraction = Number(amount % base) / Number(base);
    return (whole + fraction).toLocaleString('en-US', { maximumFractionDigits: 2 });
  } catch {
    return '0';
  }
}

function serializeExecutionQuote(quote: Awaited<ReturnType<typeof sizeMentoInputForOutputCap>>): CycleMentoExecutionQuote {
  return {
    amountIn: quote.amountIn.toString(),
    maxAmountIn: quote.maxAmountIn.toString(),
    targetAmountOut: quote.targetAmountOut.toString(),
    expectedAmountOut: quote.expectedAmountOut.toString(),
    expectedAmountOutAtMaxInput: quote.expectedAmountOutAtMaxInput.toString(),
    targetOutputReachable: quote.targetOutputReachable,
    sizingConstraint: quote.sizingConstraint,
    hops: quote.hops,
    poolTypes: quote.poolTypes,
    poolAddresses: quote.poolAddresses,
    costPercent: quote.costPercent,
  };
}

/**
 * Revalidate the fiat-sized authority ceiling against the live Mento route.
 * The output target is the capped payment amount, so a better pool rate reduces
 * the input instead of silently over-protecting; a worse pool rate leaves the
 * independent authority ceiling binding and records partial expected coverage.
 */
export async function sizeCycleExecutionPlanWithLiveMentoQuote(
  plan: CycleExecutionPlan,
  now: Date,
): Promise<{ kind: 'ready'; plan: CycleExecutionPlan } | { kind: 'unsupported'; reason: string; blocker?: ReturnType<typeof classifyMentoExecutionError> }> {
  const tokenOutMeta = CELO_TOKEN_ADDRESSES[plan.tokenOut];
  const targetAmountOut = usdToTokenBaseUnitsFloor(plan.amountUsd, tokenOutMeta?.decimals ?? 18);
  if (!targetAmountOut) {
    return { kind: 'unsupported', reason: 'Could not convert the protected USD amount into a positive target output without rounding authority upward' };
  }

  try {
    const quote = await sizeMentoInputForOutputCap({
      chainId: plan.chainId,
      tokenIn: plan.tokenInAddress,
      tokenOut: plan.tokenOutAddress,
      maxAmountIn: BigInt(plan.amountIn),
      targetAmountOut,
    });
    return {
      kind: 'ready',
      plan: {
        ...plan,
        amountIn: quote.amountIn.toString(),
        executionQuote: serializeExecutionQuote(quote),
      },
    };
  } catch (error) {
    const blocker = classifyMentoExecutionError(error);
    const schedule = getMentoFxMarketHoursStatus(now);
    const reopening = blocker === 'market-closed' && schedule.reopensAt
      ? ` Scheduled reopening: ${schedule.reopensAt}.`
      : '';
    return {
      kind: 'unsupported',
      reason: `${describeMentoExecutionBlocker(blocker)} — cycle protection is advisory-only.${reopening}`,
      blocker,
    };
  }
}

/**
 * Discriminated union returned by `loadCycleForExecution`. The Guardian loop
 * uses `kind` to decide whether to:
 *   - `ready`    — re-project the queued candidate as eligible for THIS tick.
 *   - `stale`    — dequeue the cycle proposal so it isn't re-evaluated next tick
 *                  (cycle deleted, status no longer active, monitoring off, or
 *                  payment date outside the 14-day window).
 *   - `transient` — leave the queue entry alone: a Mongo read failed (network
 *                  hiccup, replica lag). The cycle-monitor will re-propose on
 *                  its next tick; dropping the in-queue pointer here would lose
 *                  the user's drawer visibility until that re-propose lands.
 */
export type LoadCycleResult =
  | { kind: 'ready'; context: CycleExecutionContext }
  | { kind: 'unsupported'; reason: string }
  | { kind: 'stale' }
  | { kind: 'transient'; error: string };

/**
 * Load the matching PurchaseCycle and validate it's still in a state where
 * Guardian may auto-execute protection. Returns a discriminated union so the
 * caller can distinguish stale (drop) from transient (retry next tick) — a
 * transient MongoDB error is NOT a stale signal.
 *
 * `now` is injectable for tests.
 */
export async function loadCycleForExecution(
  userAddress: string,
  cycleId: string,
  vault: {
    chainId: number | null | undefined;
    allocations: CycleVaultAllocation[] | null | undefined;
  },
  now: Date = new Date(),
): Promise<LoadCycleResult> {
  // Distinguish "cycle doc is gone / state no longer eligible" (stale → drop)
  // from "we could not read the cycle at all" (transient → leave queue alone).
  // Without this split, every MongoDB hiccup would silently drop the user's
  // drawer-visible proposal until cycle-monitor re-enqueues it.
  let cycle: Awaited<ReturnType<typeof PurchaseCycle.findOne>>;
  try {
    cycle = await PurchaseCycle.findOne({ _id: cycleId, userAddress }).lean();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[cycle-execution] transient PurchaseCycle read error for ${userAddress}/${cycleId}: ${message}`);
    return { kind: 'transient', error: message };
  }
  if (!cycle) return { kind: 'stale' };
  if (cycle.status !== 'active') return { kind: 'stale' };
  if (!cycle.monitoringEnabled) return { kind: 'stale' };
  if (cycle.cycleProtectionExecutionStatus) return { kind: 'stale' };
  const paymentIso = new Date(cycle.paymentDate).toISOString().slice(0, 10);
  // Inline days-until arithmetic: matches `daysUntilPaymentDate` in the
  // shared package. Recomputing here avoids the dependency surface for
  // this simple formula and keeps the helper self-contained.
  const start = Date.parse(now.toISOString().slice(0, 10));
  const end = Date.parse(paymentIso);
  const daysUntil = Math.round((end - start) / 86_400_000);
  if (daysUntil < 0 || daysUntil > CYCLE_AUTO_EXECUTION_WINDOW_DAYS) return { kind: 'stale' };

  const targetCurrency = (cycle.targetCurrency || '').toUpperCase().trim();
  if (targetCurrency !== 'USD') {
    return {
      kind: 'unsupported',
      reason: `${targetCurrency || 'Unknown'}-target cycle protection is advisory-only until a verified non-USD execution rail is available`,
    };
  }

  const localCurrency = (cycle.localCurrency || '').toUpperCase().trim();
  const conversion = CYCLE_INPUT_TOKEN_BY_CURRENCY[localCurrency]
    ? await getLocalStableConversion({ currency: localCurrency }).catch(() => null)
    : null;
  const executionPlan = deriveCycleExecutionPlan({
    localCurrency: cycle.localCurrency,
    targetAmountUsd: cycle.targetAmountUsd,
    maxProtectionAmountUsd: cycle.maxProtectionAmountUsd,
    conversion,
    permissionChainId: vault.chainId,
  });
  if (executionPlan.kind === 'unsupported') return executionPlan;
  const quoteSized = await sizeCycleExecutionPlanWithLiveMentoQuote(executionPlan.plan, now);
  if (quoteSized.kind === 'unsupported') return quoteSized;
  const sizedPlan = quoteSized.plan;
  const availableBaseUnits = cycleProtectionAllocationBalance(vault.allocations, sizedPlan.tokenIn);
  if (availableBaseUnits == null || availableBaseUnits < BigInt(sizedPlan.amountIn)) {
    return {
      kind: 'unsupported',
      reason: `Vault does not hold enough ${sizedPlan.tokenIn} for the quote-sized protection input`,
    };
  }
  const amountUsd = sizedPlan.amountUsd;
  const totalUsd = cycle.targetAmountUsd;
  const partialLine = amountUsd < totalUsd ? ` of the ${formatUsdAmount(totalUsd)} payment` : '';
  const conversionRate = sizedPlan.conversion.localPerUsd.toLocaleString('en-US', { maximumFractionDigits: 6 });
  const quote = sizedPlan.executionQuote;
  const expectedOutput = quote ? baseUnitsToDisplayAmount(quote.expectedAmountOut, CELO_TOKEN_ADDRESSES[sizedPlan.tokenOut]?.decimals ?? 18) : null;
  const quoteLine = quote
    ? quote.sizingConstraint === 'target-output'
      ? ` Live Mento ${quote.poolTypes.join('+')} quote sizes the input so expected USDm output stays within the protected amount.`
      : ` Live Mento ${quote.poolTypes.join('+')} quote is worse than the authority rate, so the payment cap binds; expected output is about $${expectedOutput} of the ${formatUsdAmount(amountUsd)} target.`
    : '';
  const routeEvidenceLine = quote
    ? ` Route evidence: ${quote.hops} hop${quote.hops === 1 ? '' : 's'} via ${quote.poolTypes.map((type, index) => `${type} pool ${quote.poolAddresses[index]}`).join(' → ')}${quote.costPercent == null ? '' : `, cached route cost ${quote.costPercent}%`}.`
    : '';
  const reasoning = `Auto-protected ${cycle.localCurrency}\u2192USD cycle: ${formatUsdAmount(amountUsd)}${partialLine} due ${paymentIso}, ${daysUntil}d remaining. Input sized at ${conversionRate} ${localCurrency}/USD from the ${sizedPlan.conversion.rateDate} FX snapshot and bounded by the live Mento quote.${quoteLine}${routeEvidenceLine} User opted in to cycle auto-execution within the payment cap.`;
  return {
    kind: 'ready',
    context: {
      cycle: {
        _id: String(cycle._id),
        userAddress: cycle.userAddress,
        localCurrency: cycle.localCurrency,
        targetCurrency: cycle.targetCurrency,
        targetAmountUsd: totalUsd,
        paymentDateIso: paymentIso,
      },
      targetToken: sizedPlan.tokenOut,
      protectionAmountUsd: amountUsd,
      executionPlan: sizedPlan,
      reasoning,
      daysUntil,
    },
  };
}

/** Atomically reserve a cycle before its queue item is dequeued. */
export async function claimCycleExecution(
  userAddress: string,
  cycleId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const claimed = await PurchaseCycle.findOneAndUpdate(
    {
      _id: cycleId,
      userAddress,
      status: 'active',
      monitoringEnabled: true,
      cycleProtectionExecutionStatus: { $exists: false },
    },
    {
      $set: {
        cycleProtectionExecutionStatus: 'claimed',
        cycleProtectionClaimedAt: now,
      },
    },
    { new: true },
  ).lean();
  return Boolean(claimed);
}

/** Release only an unsubmitted claim when queue ownership could not be obtained. */
export async function releaseCycleExecutionClaim(userAddress: string, cycleId: string): Promise<void> {
  await PurchaseCycle.updateOne(
    { _id: cycleId, userAddress, cycleProtectionExecutionStatus: 'claimed' },
    {
      $unset: {
        cycleProtectionExecutionStatus: 1,
        cycleProtectionClaimedAt: 1,
      },
    },
  );
}

/** Persist a terminal result. Failed/uncertain attempts are never retried automatically. */
export async function finishCycleExecution(
  userAddress: string,
  cycleId: string,
  result: { status: 'executed'; txHash: string } | { status: 'failed'; error: string },
  now: Date = new Date(),
): Promise<void> {
  await PurchaseCycle.updateOne(
    { _id: cycleId, userAddress, cycleProtectionExecutionStatus: 'claimed' },
    result.status === 'executed'
      ? {
          $set: {
            cycleProtectionExecutionStatus: 'executed',
            cycleProtectionExecutedAt: now,
            cycleProtectionTxHash: result.txHash,
            monitoringEnabled: false,
          },
          $unset: { cycleProtectionError: 1 },
        }
      : {
          $set: {
            cycleProtectionExecutionStatus: 'failed',
            cycleProtectionError: result.error.slice(0, 500),
            monitoringEnabled: false,
          },
        },
  );
}
