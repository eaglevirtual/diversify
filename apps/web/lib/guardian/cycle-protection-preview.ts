/**
 * Read-only live preview for manual supplier-payment protection.
 *
 * The autonomous rail already sizes against a live Mento quote. This module
 * reuses that exact boundary for the default manual path: the authenticated
 * user sees what input the current route would use, then Exchange re-quotes
 * before their wallet signs. Nothing here builds or submits a transaction.
 */

import { ethers } from 'ethers';
import { NETWORKS } from '@/config';
import { CELO_TOKEN_ADDRESSES, CELO_TOKEN_ADDRESS_BY_SYMBOL } from '@diversifi/shared/src/config/celo-tokens';
import {
  getLocalStableConversion,
  type LocalStableConversion,
} from '@diversifi/shared/src/services/fx-drag/local-stable-conversion';
import { resolvePaymentProtectionBound } from '@diversifi/shared/src/services/fx-drag/payment-protection';
import { getMentoFxMarketHoursStatus } from '@diversifi/shared/src/services/swap/mento-sdk.service';
import type {
  CycleProtectionPreview,
  CycleProtectionPreviewBlockerCode,
} from '@diversifi/shared/src/types/cycle-protection-preview';
import {
  cycleProtectionInputTokenForCurrency,
  deriveCycleExecutionPlan,
  sizeCycleExecutionPlanWithLiveMentoQuote,
  type CycleExecutionPlan,
} from './cycle-execution';

const CELO_MAINNET_CHAIN_ID = 42220;
const BALANCE_TIMEOUT_MS = 8_000;

export interface CycleProtectionPreviewCycle {
  _id: unknown;
  localCurrency: string;
  targetCurrency: string;
  paymentDate: Date | string;
  targetAmountUsd: number;
  maxProtectionAmountUsd?: number | null;
}

export interface CycleProtectionPreviewDeps {
  now?: Date;
  conversionFor?: (currency: string) => Promise<LocalStableConversion | null>;
  readBalance?: (args: { userAddress: string; tokenAddress: string; chainId: number }) => Promise<string>;
  sizePlan?: typeof sizeCycleExecutionPlanWithLiveMentoQuote;
}

function exchangeSymbol(symbol: string): string {
  if (symbol === 'cUSD') return 'USDm';
  if (symbol === 'cEUR') return 'EURm';
  if (symbol === 'cREAL') return 'BRLm';
  return symbol;
}

function trimDecimal(input: string): string {
  if (!input.includes('.')) return input;
  const trimmed = input.replace(/0+$/, '').replace(/\.$/, '');
  return trimmed === '' ? '0' : trimmed;
}

function formatTokenAmount(raw: string, decimals: number, maxDecimals?: number): string {
  try {
    let formatted = ethers.utils.formatUnits(raw, decimals);
    if (maxDecimals != null && formatted.includes('.')) {
      const [whole, fraction = ''] = formatted.split('.');
      formatted = fraction.length > maxDecimals ? `${whole}.${fraction.slice(0, maxDecimals)}` : formatted;
    }
    return trimDecimal(formatted);
  } catch {
    return '0';
  }
}

async function withDeadline<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readCeloErc20Balance(args: { userAddress: string; tokenAddress: string; chainId: number }): Promise<string> {
  const rpc = args.chainId === NETWORKS.CELO_MAINNET.chainId
    ? NETWORKS.CELO_MAINNET.rpcUrl
    : NETWORKS.CELO_SEPOLIA.rpcUrl;
  const provider = new ethers.providers.StaticJsonRpcProvider({ url: rpc, timeout: BALANCE_TIMEOUT_MS }, args.chainId);
  const contract = new ethers.Contract(
    args.tokenAddress,
    ['function balanceOf(address) view returns (uint256)'],
    provider,
  );
  const balance = await withDeadline(
    contract.balanceOf(args.userAddress) as Promise<ethers.BigNumber>,
    BALANCE_TIMEOUT_MS,
    'Celo token balance read',
  );
  return balance.toString();
}

function isoDate(input: Date | string): string | null {
  const ms = input instanceof Date ? input.getTime() : Date.parse(input);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

function basePreview(args: {
  cycle: CycleProtectionPreviewCycle;
  paymentDate: string;
  effectiveProtectionAmountUsd: number;
  now: Date;
}): Omit<CycleProtectionPreview, 'status'> {
  return {
    cycleId: String(args.cycle._id),
    checkedAt: args.now.toISOString(),
    localCurrency: args.cycle.localCurrency.toUpperCase().trim(),
    targetCurrency: args.cycle.targetCurrency.toUpperCase().trim(),
    paymentDate: args.paymentDate,
    targetAmountUsd: args.cycle.targetAmountUsd,
    effectiveProtectionAmountUsd: args.effectiveProtectionAmountUsd,
    market: getMentoFxMarketHoursStatus(args.now),
  };
}

function blockedPreview(args: {
  base: Omit<CycleProtectionPreview, 'status'>;
  code: CycleProtectionPreviewBlockerCode;
  reason: string;
}): CycleProtectionPreview {
  return {
    ...args.base,
    status: 'blocked',
    blocked: { code: args.code, reason: args.reason },
  };
}

function deriveFailureCode(reason: string): CycleProtectionPreviewBlockerCode {
  const lower = reason.toLowerCase();
  if (lower.includes('does not hold enough')) return 'insufficient-balance';
  if (lower.includes('invalid payment protection bound')) return 'invalid-protection-bound';
  if (lower.includes('rate')) return 'rate-unavailable';
  return 'unsupported-currency';
}

export async function buildCycleProtectionPreview(
  cycle: CycleProtectionPreviewCycle,
  userAddress: string,
  deps: CycleProtectionPreviewDeps = {},
): Promise<CycleProtectionPreview> {
  const now = deps.now ?? new Date();
  const paymentDate = isoDate(cycle.paymentDate);

  let effectiveProtectionAmountUsd: number;
  try {
    effectiveProtectionAmountUsd = resolvePaymentProtectionBound({
      targetAmountUsd: cycle.targetAmountUsd,
      maxProtectionAmountUsd: cycle.maxProtectionAmountUsd,
    }).effectiveProtectionAmountUsd;
  } catch (error) {
    const base = {
      cycleId: String(cycle._id),
      checkedAt: now.toISOString(),
      localCurrency: (cycle.localCurrency || '').toUpperCase().trim(),
      targetCurrency: (cycle.targetCurrency || '').toUpperCase().trim(),
      paymentDate: paymentDate ?? 'invalid-date',
      targetAmountUsd: cycle.targetAmountUsd,
      effectiveProtectionAmountUsd: 0,
      market: getMentoFxMarketHoursStatus(now),
    };
    return blockedPreview({
      base,
      code: 'invalid-protection-bound',
      reason: error instanceof Error ? error.message : 'Invalid payment protection bound',
    });
  }

  if (!paymentDate) {
    return blockedPreview({
      base: basePreview({ cycle, paymentDate: 'invalid-date', effectiveProtectionAmountUsd, now }),
      code: 'invalid-protection-bound',
      reason: 'The saved payment date is invalid',
    });
  }
  const base = basePreview({ cycle, paymentDate, effectiveProtectionAmountUsd, now });

  if (base.targetCurrency !== 'USD') {
    return blockedPreview({
      base,
      code: 'unsupported-target',
      reason: `${base.targetCurrency || 'Unknown'}-target payment protection is review-only until a verified non-USD execution rail is available`,
    });
  }

  const tokenIn = cycleProtectionInputTokenForCurrency(base.localCurrency);
  if (!tokenIn) {
    return blockedPreview({
      base,
      code: 'unsupported-currency',
      reason: `${base.localCurrency || 'Unknown'} payment protection is review-only until a verified local-stable execution rail is available`,
    });
  }

  const conversion = await (deps.conversionFor ?? ((currency: string) => getLocalStableConversion({ currency })))(base.localCurrency)
    .catch(() => null);
  if (!conversion) {
    return blockedPreview({
      base,
      code: 'rate-unavailable',
      reason: `No fresh verifiable ${base.localCurrency}/USD rate — manual protection is unavailable rather than estimated`,
    });
  }

  const tokenInAddress = CELO_TOKEN_ADDRESS_BY_SYMBOL[tokenIn];
  const tokenInMeta = CELO_TOKEN_ADDRESSES[tokenIn];
  if (!tokenInAddress || !tokenInMeta) {
    return blockedPreview({
      base,
      code: 'unsupported-currency',
      reason: `No verified Celo token address is registered for ${tokenIn}`,
    });
  }

  let balance: string;
  try {
    balance = await (deps.readBalance ?? readCeloErc20Balance)({
      userAddress,
      tokenAddress: tokenInAddress,
      chainId: CELO_MAINNET_CHAIN_ID,
    });
    BigInt(balance);
  } catch (error) {
    console.warn(`[cycle-protection-preview] balance read failed for ${tokenIn}:`, error);
    return blockedPreview({
      base,
      code: 'balance-unavailable',
      reason: `Could not verify the wallet's ${exchangeSymbol(tokenIn)} balance — manual protection is unavailable rather than guessed`,
    });
  }

  const derived = deriveCycleExecutionPlan({
    localCurrency: base.localCurrency,
    targetAmountUsd: cycle.targetAmountUsd,
    maxProtectionAmountUsd: cycle.maxProtectionAmountUsd,
    conversion,
    permissionChainId: CELO_MAINNET_CHAIN_ID,
  });
  if (derived.kind === 'unsupported') {
    return blockedPreview({
      base,
      code: deriveFailureCode(derived.reason),
      reason: derived.reason,
    });
  }

  const sized = await (deps.sizePlan ?? sizeCycleExecutionPlanWithLiveMentoQuote)(derived.plan, now);
  if (sized.kind === 'unsupported') {
    return blockedPreview({
      base,
      code: sized.blocker ?? 'quote-unavailable',
      reason: sized.reason,
    });
  }

  const plan: CycleExecutionPlan = sized.plan;
  const quote = plan.executionQuote;
  if (!quote) {
    return blockedPreview({
      base,
      code: 'quote-unavailable',
      reason: 'Live Mento sizing completed without route evidence — manual protection is unavailable',
    });
  }
  if (BigInt(balance) < BigInt(plan.amountIn)) {
    return blockedPreview({
      base,
      code: 'insufficient-balance',
      reason: `Wallet does not hold enough ${exchangeSymbol(tokenIn)} for the quote-sized protection input`,
    });
  }

  const amountInInput = formatTokenAmount(plan.amountIn, tokenInMeta.decimals);
  const amountInDisplay = formatTokenAmount(plan.amountIn, tokenInMeta.decimals, 4);
  const maxAmountInDisplay = formatTokenAmount(quote.maxAmountIn, tokenInMeta.decimals, 4);
  const balanceDisplay = formatTokenAmount(balance, tokenInMeta.decimals, 4);
  const outputDecimals = CELO_TOKEN_ADDRESSES[plan.tokenOut]?.decimals ?? 18;
  const expectedOutputDisplay = formatTokenAmount(quote.expectedAmountOut, outputDecimals, 4);
  const inputExchangeToken = exchangeSymbol(tokenIn);
  const outputExchangeToken = exchangeSymbol(plan.tokenOut);
  const sizingLine = quote.sizingConstraint === 'target-output'
    ? 'the protected output target sizes the input'
    : 'the payment authority ceiling sizes the input';

  return {
    ...base,
    status: 'ready',
    input: {
      token: tokenIn,
      exchangeToken: inputExchangeToken,
      address: tokenInAddress,
      amountIn: plan.amountIn,
      maxAmountIn: quote.maxAmountIn,
      amountInInput,
      amountInDisplay,
      maxAmountInDisplay,
      balance,
      balanceDisplay,
    },
    output: {
      token: outputExchangeToken,
      address: plan.tokenOutAddress,
      targetAmountOut: quote.targetAmountOut,
      expectedAmountOut: quote.expectedAmountOut,
      expectedAmountOutAtMaxInput: quote.expectedAmountOutAtMaxInput,
      expectedAmountOutDisplay: expectedOutputDisplay,
      targetOutputReachable: quote.targetOutputReachable,
      sizingConstraint: quote.sizingConstraint,
    },
    route: {
      hops: quote.hops,
      poolTypes: quote.poolTypes,
      poolAddresses: quote.poolAddresses,
      costPercent: quote.costPercent,
    },
    fx: {
      localPerUsd: conversion.localPerUsd,
      rateDate: conversion.rateDate,
      sourceNote: conversion.sourceNote,
    },
    prefill: {
      fromToken: inputExchangeToken,
      toToken: outputExchangeToken,
      amount: amountInInput,
      fromChainId: CELO_MAINNET_CHAIN_ID,
      toChainId: CELO_MAINNET_CHAIN_ID,
      reason: `Payment protection for the ${base.localCurrency} obligation due ${paymentDate}; ${sizingLine}. Exchange re-quotes before signature.`,
    },
  };
}
