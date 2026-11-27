/**
 * Live manual-review evidence for a supplier-payment protection move.
 *
 * This is a read-only preview: it proves what the Mento route quoted when the
 * authenticated user opened review, but it is never an execution guarantee.
 * Exchange must re-quote before the user signs.
 */

export type CycleProtectionPreviewBlockerCode =
  | 'unsupported-currency'
  | 'unsupported-target'
  | 'invalid-protection-bound'
  | 'rate-unavailable'
  | 'balance-unavailable'
  | 'insufficient-balance'
  | 'market-closed'
  | 'trading-paused'
  | 'route-missing'
  | 'quote-unavailable';

export interface CycleProtectionPreviewMarketStatus {
  status: 'open' | 'closed';
  reason: 'open' | 'weekend' | 'holiday' | 'holiday-eve';
  reopensAt?: string;
}

export interface CycleProtectionPreview {
  status: 'ready' | 'blocked';
  cycleId: string;
  checkedAt: string;
  localCurrency: string;
  targetCurrency: string;
  paymentDate: string;
  targetAmountUsd: number;
  effectiveProtectionAmountUsd: number;
  market: CycleProtectionPreviewMarketStatus;
  input?: {
    /** Internal registry symbol used by the execution planner (for example cREAL). */
    token: string;
    /** Canonical Exchange/prefill symbol (for example BRLm). */
    exchangeToken: string;
    address: string;
    /** Final quote-sized input in ERC-20 base units. */
    amountIn: string;
    /** Fiat-derived hard authority ceiling in ERC-20 base units. */
    maxAmountIn: string;
    /** Full-precision decimal string suitable for the Exchange amount field. */
    amountInInput: string;
    amountInDisplay: string;
    maxAmountInDisplay: string;
    balance: string;
    balanceDisplay: string;
  };
  output?: {
    token: string;
    address: string;
    targetAmountOut: string;
    expectedAmountOut: string;
    expectedAmountOutAtMaxInput: string;
    expectedAmountOutDisplay: string;
    targetOutputReachable: boolean;
    sizingConstraint: 'target-output' | 'input-authority';
  };
  route?: {
    hops: number;
    poolTypes: string[];
    poolAddresses: string[];
    costPercent: number | null;
  };
  fx?: {
    localPerUsd: number;
    rateDate: string;
    sourceNote: string;
  };
  blocked?: {
    code: CycleProtectionPreviewBlockerCode;
    reason: string;
  };
  prefill?: {
    fromToken: string;
    toToken: string;
    amount: string;
    fromChainId: number;
    toChainId: number;
    reason: string;
  };
}
