/**
 * Local-stable conversion sizing.
 *
 * Payment protection caps are USD-denominated authority bounds, but Mento
 * local stables are token-denominated on chain. These helpers make the
 * conversion explicit, dated, and conservative: unavailable or stale rates
 * produce no conversion, and token amounts are rounded down rather than
 * widening the user's cap.
 */

import {
  buildLiveRateProvider,
  type LiveRateProvider,
} from '../fx-netting/rate-adapter';

export interface LocalStableConversion {
  currency: string;
  /** Units of local currency per one USD (for example, KES per USD). */
  localPerUsd: number;
  /** USD value of one local-stable token at the same rate. */
  usdPerToken: number;
  rateDate: string;
  sourceNote: string;
}

export const DEFAULT_MAX_FX_RATE_AGE_MS = 4 * 86_400_000;

export function isFreshFxRateDate(
  rateDate: string | null | undefined,
  now: Date = new Date(),
  maxAgeMs: number = DEFAULT_MAX_FX_RATE_AGE_MS,
): boolean {
  if (!rateDate) return false;
  const rateMs = Date.parse(rateDate);
  if (!Number.isFinite(rateMs)) return false;
  const ageMs = now.getTime() - rateMs;
  // A small future skew is normal for dated daily FX snapshots; anything
  // older than the configured window is not an execution-grade input.
  return ageMs <= maxAgeMs && ageMs >= -86_400_000;
}

export async function getLocalStableConversion(args: {
  currency: string;
  provider?: LiveRateProvider;
  now?: Date;
  maxRateAgeMs?: number;
}): Promise<LocalStableConversion | null> {
  const currency = args.currency.toUpperCase().trim();
  if (!/^[A-Z]{3}$/.test(currency) || currency === 'USD') return null;

  let provider: LiveRateProvider | null = null;
  try {
    provider = args.provider ?? await buildLiveRateProvider();
  } catch {
    return null;
  }
  if (!provider.hasRate(currency)) return null;
  if (!isFreshFxRateDate(provider.date, args.now ?? new Date(), args.maxRateAgeMs)) return null;

  const localPerUsd = provider.midRate('USD', currency);
  if (!Number.isFinite(localPerUsd) || localPerUsd <= 0 || localPerUsd > 1_000_000) return null;

  return {
    currency,
    localPerUsd,
    usdPerToken: 1 / localPerUsd,
    rateDate: provider.date!,
    sourceNote: provider.sourceNote,
  };
}

/**
 * Convert a USD cap into token base units at a local-per-USD rate. The
 * result is floored at micro-token precision before scaling to the token's
 * decimals, so floating-point or integer rounding never increases authority.
 */
export function amountInBaseUnitsForUsdCap(args: {
  usdCap: number;
  localPerUsd: number;
  decimals: number;
}): string | null {
  const { usdCap, localPerUsd, decimals } = args;
  if (
    !Number.isFinite(usdCap) || usdCap <= 0 ||
    !Number.isFinite(localPerUsd) || localPerUsd <= 0 ||
    !Number.isSafeInteger(decimals) || decimals < 0 || decimals > 30
  ) return null;

  const microTokenUnits = Math.floor(usdCap * localPerUsd * 1_000_000);
  if (!Number.isSafeInteger(microTokenUnits) || microTokenUnits <= 0) return null;
  const micro = BigInt(microTokenUnits);

  if (decimals >= 6) {
    return (micro * 10n ** BigInt(decimals - 6)).toString();
  }
  const baseUnits = micro / (10n ** BigInt(6 - decimals));
  return baseUnits > 0n ? baseUnits.toString() : null;
}
