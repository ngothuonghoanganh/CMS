import { describe, expect, it } from 'vitest';
import { dateSchema, isGoogleMapsUrl, mapsLinkSchema } from './content.js';

describe('Google Maps links (ADR-038)', () => {
  it.each([
    'https://maps.app.goo.gl/abc123',
    'https://www.google.com/maps/place/Ben+Thanh',
    'https://google.com/maps?q=10.77,106.70',
    'https://maps.google.com/?q=Smile+Care',
    'https://goo.gl/maps/xyz',
  ])('accepts %s', (url) => {
    expect(isGoogleMapsUrl(url)).toBe(true);
  });

  it.each([
    'http://maps.app.goo.gl/abc123',
    'https://www.google.com/search?q=maps',
    'https://www.google.com/mapsevil',
    'https://goo.gl/other',
    'https://maps.example.com/maps',
    'https://maps.google.com.evil.com/',
    'javascript:alert(1)',
    'maps.app.goo.gl/abc',
  ])('refuses %s', (url) => {
    expect(isGoogleMapsUrl(url)).toBe(false);
  });

  it('lets a button stay empty until the owner has a link', () => {
    expect(mapsLinkSchema.safeParse({ kind: 'url', url: '' }).success).toBe(true);
    expect(mapsLinkSchema.safeParse({ kind: 'url', url: 'https://example.com' }).success).toBe(
      false,
    );
  });
});

describe('dateSchema', () => {
  it('takes a real calendar day or nothing', () => {
    expect(dateSchema.safeParse('2026-12-31').success).toBe(true);
    expect(dateSchema.safeParse('2028-02-29').success).toBe(true);
    expect(dateSchema.safeParse('').success).toBe(true);
  });

  it.each(['2026-02-30', '2026-13-01', '31/12/2026', '2026-1-5', ' 2026-12-31'])(
    'refuses %s',
    (value) => {
      expect(dateSchema.safeParse(value).success).toBe(false);
    },
  );
});
