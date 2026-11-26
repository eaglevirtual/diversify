import { describe, expect, it } from 'vitest';
import {
  formatPaymentProtectionBound,
  isValidPaymentAmountUsd,
  isValidPaymentProtectionCap,
  parsePaymentProtectionCapInput,
  resolvePaymentProtectionBound,
} from '../payment-protection';

describe('resolvePaymentProtectionBound', () => {
  it('uses the payment amount as the default ceiling', () => {
    expect(resolvePaymentProtectionBound({ targetAmountUsd: 5000 })).toEqual({
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 5000,
      effectiveProtectionAmountUsd: 5000,
      bindingInput: 'payment_amount',
      partialCoverage: false,
    });
  });

  it('a lower user cap creates partial coverage and becomes binding', () => {
    const bound = resolvePaymentProtectionBound({
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 1250.5,
    });
    expect(bound.effectiveProtectionAmountUsd).toBe(1250.5);
    expect(bound.bindingInput).toBe('payment_cap');
    expect(bound.partialCoverage).toBe(true);
  });

  it('rejects caps that would widen authority beyond the payment', () => {
    expect(() => resolvePaymentProtectionBound({
      targetAmountUsd: 100,
      maxProtectionAmountUsd: 100.01,
    })).toThrow(/cannot exceed/);
  });

  it('rejects non-positive amounts fail-closed', () => {
    for (const amount of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => resolvePaymentProtectionBound({
        targetAmountUsd: 100,
        maxProtectionAmountUsd: amount,
      })).toThrow(/positive USD amount/);
    }
  });

  it('parses blank input as the payment ceiling and valid input to cents', () => {
    expect(parsePaymentProtectionCapInput('', 5000)).toEqual({ ok: true, value: null });
    expect(parsePaymentProtectionCapInput(' 1250.5 ', 5000)).toEqual({ ok: true, value: 1250.5 });
    expect(parsePaymentProtectionCapInput('.5', 5000)).toEqual({ ok: true, value: 0.5 });
    expect(parsePaymentProtectionCapInput('5001', 5000)).toEqual({ ok: false });
    expect(parsePaymentProtectionCapInput('10.001', 5000)).toEqual({ ok: false });
  });

  it('payment amounts and caps require positive whole-cent precision', () => {
    expect(isValidPaymentAmountUsd(0.01)).toBe(true);
    expect(isValidPaymentAmountUsd(100.01)).toBe(true);
    expect(isValidPaymentAmountUsd(0.001)).toBe(false);
    expect(isValidPaymentAmountUsd(100.001)).toBe(false);
    expect(isValidPaymentAmountUsd(Number.NaN)).toBe(false);
  });

  it('API validation requires whole cents within the payment ceiling', () => {
    expect(isValidPaymentProtectionCap(1250.5, 5000)).toBe(true);
    expect(isValidPaymentProtectionCap(1250.501, 5000)).toBe(false);
    expect(isValidPaymentProtectionCap(0.001, 5000)).toBe(false);
    expect(isValidPaymentProtectionCap(5001, 5000)).toBe(false);
  });

  it('never rounds fractional-cent authority upward', () => {
    const bound = resolvePaymentProtectionBound({
      targetAmountUsd: 100.999,
      maxProtectionAmountUsd: 100.999,
    });
    expect(bound.effectiveProtectionAmountUsd).toBe(100.99);
  });

  it('the bound sentence names the binding input', () => {
    expect(formatPaymentProtectionBound(resolvePaymentProtectionBound({
      targetAmountUsd: 5000,
      maxProtectionAmountUsd: 2500,
    }))).toContain('your payment cap sets the maximum');
    expect(formatPaymentProtectionBound(resolvePaymentProtectionBound({
      targetAmountUsd: 5000,
    }))).toContain('the payment amount sets the ceiling');
  });
});
