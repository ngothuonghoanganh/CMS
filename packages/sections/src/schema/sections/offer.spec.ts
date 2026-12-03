import { describe, expect, it } from 'vitest';
import { formatDeadline, isOfferExpired, offerEndsAt } from './offer.js';

describe('offer deadline (ADR-038)', () => {
  it('ends at midnight in Vietnam after the deadline day', () => {
    // 2026-12-31 23:59:59.999 in Vietnam is 16:59:59.999 UTC.
    expect(offerEndsAt('2026-12-31')).toBe(Date.parse('2026-12-31T17:00:00.000Z'));
    expect(isOfferExpired('2026-12-31', Date.parse('2026-12-31T16:59:59.999Z'))).toBe(false);
    expect(isOfferExpired('2026-12-31', Date.parse('2026-12-31T17:00:00.000Z'))).toBe(true);
  });

  it('crosses months and years', () => {
    expect(offerEndsAt('2026-02-28')).toBe(Date.parse('2026-02-28T17:00:00.000Z'));
    expect(offerEndsAt('2026-12-31')).toBe(Date.parse('2026-12-31T17:00:00.000Z'));
  });

  it('never ends without a deadline', () => {
    expect(offerEndsAt('')).toBeNull();
    expect(isOfferExpired('', Date.parse('2999-01-01T00:00:00Z'))).toBe(false);
  });

  it('writes the date as Vietnamese readers do', () => {
    expect(formatDeadline('2026-03-09')).toBe('09/03/2026');
  });
});
