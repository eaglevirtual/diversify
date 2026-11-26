/**
 * USD valuation for permission-debit accounting.
 *
 * Spending permissions are USD-denominated, while amountIn is denominated in
 * the funding token. This module resolves that conversion independently of the
 * recommendation caller. USD-pegged funding tokens use the app's existing 1:1
 * permission convention; local Mento stables require a fresh dated FX rate and
 * everything unpriced returns null so callers fail closed.
 */

import { CELO_TOKEN_ADDRESSES } from '../../config/celo-tokens';
import { buildLiveRateProvider, type LiveRateProvider } from '../fx-netting/rate-adapter';
import { isFreshFxRateDate, DEFAULT_MAX_FX_RATE_AGE_MS } from '../fx-drag/local-stable-conversion';

export type UsdPerTokenResolver = (
  tokenIn: string | undefined,
  tokenInAddress: string | undefined,
  chainId?: number,
) => number | null;

const USD_PEGGED_SYMBOLS = new Set(['CUSD', 'USDM', 'USDC', 'USDT', 'USDC.E']);
const CELO_SYMBOL_ALIASES: Record<string, string> = {
  USDm: 'cUSD',
  EURm: 'cEUR',
  BRLm: 'cREAL',
  cKES: 'KESm',
  cCOP: 'COPm',
  cPHP: 'PHPm',
};
const CURRENCY_BY_CELO_TOKEN: Record<string, string> = {
  cEUR: 'EUR',
  cREAL: 'BRL',
  KESm: 'KES',
  COPm: 'COP',
  PHPm: 'PHP',
};

export function canonicalCeloTokenSymbol(
  token: string | undefined,
  tokenAddress: string | undefined,
): string | null {
  // The executor treats a 0x tokenInAddress as the asset that actually leaves
  // the wallet. Prefer that evidence over the caller's symbol so a mismatched
  // pair cannot have a local-stable debit priced as cUSD.
  if (tokenAddress) {
    const lower = tokenAddress.toLowerCase();
    const byAddress = Object.entries(CELO_TOKEN_ADDRESSES).find(([, meta]) => meta.address.toLowerCase() === lower);
    if (byAddress) return byAddress[0];
  }
  if (token) {
    const exact = Object.keys(CELO_TOKEN_ADDRESSES).find((symbol) => symbol === token)
      ?? Object.keys(CELO_TOKEN_ADDRESSES).find((symbol) => symbol.toLowerCase() === token.toLowerCase());
    if (exact) return exact;
    const aliasKey = Object.keys(CELO_SYMBOL_ALIASES).find((symbol) => symbol.toLowerCase() === token.toLowerCase());
    if (aliasKey) return CELO_SYMBOL_ALIASES[aliasKey];
    const upper = token.toUpperCase();
    if (USD_PEGGED_SYMBOLS.has(upper)) return upper;
  }
  return null;
}

/** Convert integer base units to a floating token quantity for valuation. */
export function baseUnitsToTokenAmount(amountIn: string | undefined, decimals: number): number | null {
  if (!amountIn || !Number.isSafeInteger(decimals) || decimals < 0 || decimals > 30) return null;
  let amount: bigint;
  try {
    amount = BigInt(amountIn);
  } catch {
    return null;
  }
  if (amount <= 0n) return null;
  const base = 10n ** BigInt(decimals);
  const whole = Number(amount / base);
  const fraction = Number(amount % base) / Number(base);
  const value = whole + fraction;
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Build a synchronous resolver after fetching the dated FX table once. If the
 * table is unavailable or stale, local stables resolve to null (fail closed)
 * while USD-pegged funding remains measurable under the existing convention.
 */
export async function buildCeloUsdPerTokenResolver(args: {
  provider?: LiveRateProvider;
  now?: Date;
  maxRateAgeMs?: number;
} = {}): Promise<UsdPerTokenResolver> {
  let provider: LiveRateProvider | null = null;
  try {
    provider = args.provider ?? await buildLiveRateProvider();
  } catch {
    provider = null;
  }
  const now = args.now ?? new Date();
  const maxRateAgeMs = args.maxRateAgeMs ?? DEFAULT_MAX_FX_RATE_AGE_MS;
  const rateFresh = provider ? isFreshFxRateDate(provider.date, now, maxRateAgeMs) : false;

  return (tokenIn, tokenInAddress, chainId) => {
    const canonical = canonicalCeloTokenSymbol(tokenIn, tokenInAddress) ?? tokenIn?.toUpperCase() ?? null;
    if (!canonical) return null;
    // On Celo mainnet a supplied contract address is authoritative. If it is
    // unknown or does not match the canonical symbol it resolved to, the debit
    // is unpriced rather than being laundered through a stable symbol label.
    if (chainId === 42220 && tokenInAddress) {
      const meta = CELO_TOKEN_ADDRESSES[canonical];
      if (!meta || meta.address.toLowerCase() !== tokenInAddress.toLowerCase()) return null;
    }
    if (USD_PEGGED_SYMBOLS.has(canonical.toUpperCase())) return 1;

    const currency = CURRENCY_BY_CELO_TOKEN[canonical];
    if (!currency || !provider || !rateFresh || !provider.hasRate(currency)) return null;
    const localPerUsd = provider.midRate('USD', currency);
    if (!Number.isFinite(localPerUsd) || localPerUsd <= 0 || localPerUsd > 1_000_000) return null;
    return 1 / localPerUsd;
  };
}
