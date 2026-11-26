export function reviewInvoiceCoverage({ invoiceCents, earmarkedCents, availableCents, capCents }) {
  if (![invoiceCents, earmarkedCents, availableCents, capCents].every(n => Number.isSafeInteger(n) && n >= 0) || invoiceCents === 0) throw new RangeError('Expected nonnegative USD cents and a positive invoice');
  const gapCents = Math.max(0, invoiceCents - earmarkedCents);
  const reviewCents = Math.min(gapCents, capCents, availableCents);
  const constraint = gapCents === 0 ? 'covered' : capCents === 0 ? 'zero-cap' : availableCents === 0 ? 'no-funds' : reviewCents === capCents ? 'cap' : reviewCents === availableCents ? 'available' : 'gap';
  return { gapCents, reviewCents, remainingGapCents: gapCents - reviewCents, constraint };
}
