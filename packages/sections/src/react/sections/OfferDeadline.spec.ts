import { describe, expect, it } from 'vitest';
import { endedText, remainingText } from './OfferDeadline.js';

describe('offer countdown', () => {
  it('counts days, then hours, minutes and seconds', () => {
    const ms = ((3 * 24 + 4) * 3600 + 5 * 60 + 6) * 1000;
    expect(remainingText(ms)).toBe('Còn 3 ngày 04:05:06');
    expect(remainingText(59_000)).toBe('Còn 00:00:59');
  });

  it('says when the offer ended', () => {
    expect(endedText('2026-12-31')).toBe('Ưu đãi đã kết thúc ngày 31/12/2026');
  });
});
