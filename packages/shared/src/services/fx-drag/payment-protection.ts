/**
 * Payment-specific protection bounds.
 *
 * The payment amount is always the outer ceiling. A user may lower that ceiling
 * with a per-payment protection cap; the cap may never widen authority beyond
 * the payment itself.
 */

export interface PaymentProtectionBound {
  /** Payment amount, normalized to cents. */
  targetAmountUsd: number;
  /** Effective user/payment ceiling, normalized to cents. */
  maxProtectionAmountUsd: number;
  /** Amount the Guardian may size protection against for this payment. */
  effectiveProtectionAmountUsd: number;
  /** Which input binds the effective amount. */
  bindingInput: 'payment_amount' | 'payment_cap';
  partialCoverage: boolean;
}

function centsFor(amountUsd: number, label: string): number {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    throw new Error(`${label} must be a positive USD amount`);
  }
  // Never round authority upward. Inputs are expected in whole cents, but if
  // a legacy/client value carries a fraction of a cent, floor it: slightly
  // less protection is safe; slightly more violates the user's bound.
  const cents = Math.floor(amountUsd * 100 + 1e-9);
  if (cents <= 0) throw new Error(`${label} must be at least one cent`);
  return cents;
}

export function resolvePaymentProtectionBound(args: {
  targetAmountUsd: number;
  maxProtectionAmountUsd?: number | null;
}): PaymentProtectionBound {
  const targetCents = centsFor(args.targetAmountUsd, 'Payment amount');
  const capCents = args.maxProtectionAmountUsd == null
    ? targetCents
    : centsFor(args.maxProtectionAmountUsd, 'Payment protection cap');

  if (capCents > targetCents) {
    throw new Error('Payment protection cap cannot exceed the payment amount');
  }

  const effectiveCents = Math.min(targetCents, capCents);
  const partialCoverage = capCents < targetCents;
  return {
    targetAmountUsd: targetCents / 100,
    maxProtectionAmountUsd: capCents / 100,
    effectiveProtectionAmountUsd: effectiveCents / 100,
    bindingInput: partialCoverage ? 'payment_cap' : 'payment_amount',
    partialCoverage,
  };
}



/** True for a positive USD amount at whole-cent precision. */
export function isValidPaymentAmountUsd(amountUsd: unknown): boolean {
  if (typeof amountUsd !== 'number' || !Number.isFinite(amountUsd)) return false;
  const cents = amountUsd * 100;
  return Math.abs(cents - Math.round(cents)) < 1e-7 && amountUsd >= 0.01;
}

/** True when a numeric cap is a positive whole-cent amount inside the payment
 * ceiling. UI/API validation uses this before persistence; execution still
 * re-resolves the stored bound fail-closed. */
export function isValidPaymentProtectionCap(
  maxProtectionAmountUsd: unknown,
  targetAmountUsd: number,
): boolean {
  return isValidPaymentAmountUsd(maxProtectionAmountUsd) &&
    typeof maxProtectionAmountUsd === 'number' &&
    maxProtectionAmountUsd <= targetAmountUsd;
}

/** Parse user-entered cap text against a payment amount. Blank means the
 * payment amount itself; valid numbers are normalized to cents. */
export function parsePaymentProtectionCapInput(
  raw: string,
  targetAmountUsd: number,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(trimmed)) return { ok: false };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > targetAmountUsd) return { ok: false };
  return { ok: true, value: Math.floor(parsed * 100 + 1e-9) / 100 };
}

export function formatUsdAmount(amountUsd: number): string {
  const cents = Math.round(amountUsd * 100);
  const hasCents = cents % 100 !== 0;
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

/** One sentence suitable for the bounds row of a recommendation artifact. */
export function formatPaymentProtectionBound(bound: PaymentProtectionBound): string {
  const effective = formatUsdAmount(bound.effectiveProtectionAmountUsd);
  const target = formatUsdAmount(bound.targetAmountUsd);
  return bound.partialCoverage
    ? `Payment bound: at most ${effective} of the ${target} payment — your payment cap sets the maximum.`
    : `Payment bound: at most the full ${target} payment — the payment amount sets the ceiling.`;
}
