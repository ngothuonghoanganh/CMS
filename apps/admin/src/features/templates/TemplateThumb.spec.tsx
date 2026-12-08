import { themePresets } from '@plp/sections/schema';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { summaryFixture } from './test-fixtures';
import { TemplateThumb } from './TemplateThumb';

describe('TemplateThumb', () => {
  it('draws one band per section in its scheme of the site’s theme, as one picture', () => {
    const { sections } = summaryFixture('nha-khoa-uu-dai');
    render(
      <TemplateThumb
        sections={sections}
        themePresetId="sunset"
        label="Bản xem thu nhỏ: Nha khoa"
      />,
    );
    const picture = screen.getByRole('img', { name: 'Bản xem thu nhỏ: Nha khoa' });
    const bands = picture.querySelectorAll<HTMLElement>('[data-type]');
    expect([...bands].map((band) => band.dataset['type'])).toEqual(
      sections.map((section) => section.type),
    );
    sections.forEach((section, index) => {
      expect(bands[index]?.style.getPropertyValue('--thumb-bg')).toBe(
        themePresets.sunset.schemes[section.colorScheme].background,
      );
    });
  });

  it('draws a sample image in the band of the section that shows it (ADR-038)', () => {
    const { sections } = summaryFixture('nha-khoa-uu-dai');
    const url = 'https://cdn.example.com/public/system/samples/nha-khoa-0123456789ab.webp';
    const withImage = sections.map((section) =>
      section.type === 'hero' ? { ...section, image: { url, width: 1200, height: 900 } } : section,
    );
    render(<TemplateThumb sections={withImage} themePresetId="mint" label="Nha khoa" />);
    const hero = screen.getByRole('img', { name: 'Nha khoa' }).querySelector('[data-type="hero"]');
    const framed = [...(hero?.querySelectorAll<HTMLElement>('span') ?? [])].filter(
      (element) => element.style.backgroundImage !== '',
    );
    expect(framed).toHaveLength(1);
    expect(framed[0]?.style.backgroundImage).toContain(url);
  });

  it('draws the photo behind a background Hero, under its lines', () => {
    const { sections } = summaryFixture('spa-uu-dai-mua');
    const url = 'https://cdn.example.com/public/system/samples/spa-0123456789ab.webp';
    const withImage = sections.map((section) =>
      section.type === 'hero' ? { ...section, image: { url, width: 1200, height: 900 } } : section,
    );
    render(<TemplateThumb sections={withImage} themePresetId="gold_night" label="Spa" />);
    const hero = screen.getByRole('img', { name: 'Spa' }).querySelector('[data-type="hero"]');
    const framed = [...(hero?.querySelectorAll<HTMLElement>('span') ?? [])].filter(
      (element) => element.style.backgroundImage !== '',
    );
    expect(framed).toHaveLength(1);
    expect(framed[0]?.style.backgroundImage).toContain(url);
    // The lines sit inside the photo's band.
    expect(framed[0]?.querySelectorAll('span').length).toBeGreaterThan(0);
  });
});
