import { compositionSchema, sectionIdSchema, templateSummarySchema } from '@plp/contracts';
import { systemTemplates } from '@plp/sections/schema';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../shared/errors.js';
import {
  previewSectionIds,
  systemTemplateOrNotFound,
  systemTemplateSummaries,
  templateComposition,
  systemTemplateForRef,
  toTemplateSummary,
} from './template-catalog.js';

function errorOf(run: () => unknown): AppError {
  try {
    run();
  } catch (error) {
    if (error instanceof AppError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected an AppError');
}

const start = { kind: 'template', source: 'system', templateId: 'nha-khoa-uu-dai' } as const;

/** Sample images as the storage would serve them. */
function sampleUrls(assetId: string) {
  return { url: `https://cdn.example.com/${assetId}.webp`, width: 1200, height: 900 };
}

describe('the system catalog as the API serves it', () => {
  it('lists every system template, in the catalog’s order, as library cards', () => {
    const items = systemTemplateSummaries(sampleUrls);
    expect(items.map((item) => item.id)).toEqual(systemTemplates.map((template) => template.id));
    for (const item of items) {
      expect(templateSummarySchema.parse(item)).toEqual(item);
      expect(item.source).toBe('system');
    }
  });

  it('says a template has a form, and dates its version at midnight UTC of its day', () => {
    const summary = toTemplateSummary(systemTemplateOrNotFound('nha-khoa-uu-dai'), sampleUrls);
    expect(summary).toMatchObject({
      name: 'Ưu đãi dịch vụ nha khoa',
      goal: 'lead',
      industry: 'dental_health',
      hasForm: true,
      updatedAt: '2026-12-03T00:00:00.000Z',
      // Its own theme and style (ADR-038).
      themePresetId: 'mint',
      designStyle: 'vietnam',
    });
    expect(summary.sections).toHaveLength(8);
    expect(
      toTemplateSummary(systemTemplateOrNotFound('nha-hang-thuc-don'), sampleUrls).hasForm,
    ).toBe(false);
  });

  it('gives the band of a Hero with a sample image that image, and no other band one (ADR-038)', () => {
    const split = toTemplateSummary(systemTemplateOrNotFound('nha-khoa-uu-dai'), sampleUrls);
    const withImages = split.sections.filter((section) => section.image !== undefined);
    expect(withImages.map((section) => section.type)).toEqual(['hero']);
    expect(withImages[0]?.image?.url).toMatch(/^https:\/\/cdn\.example\.com\/0{8}/);
    const centered = toTemplateSummary(systemTemplateOrNotFound('spa-dat-lich'), sampleUrls);
    expect(centered.sections.some((section) => section.image !== undefined)).toBe(false);
  });

  it('answers 404 for an unknown template', () => {
    expect(errorOf(() => systemTemplateOrNotFound('khong-co-mau'))).toMatchObject({
      status: 404,
      code: 'not_found',
      title: 'Không tìm thấy mẫu',
    });
  });
});

describe('systemTemplateForRef', () => {
  it('returns the template at the version the user previewed', () => {
    const template = systemTemplateForRef({ ...start, version: 5 });
    expect(template.id).toBe('nha-khoa-uu-dai');
  });

  it('refuses any other version with the current one, rather than make it unseen', () => {
    // Version 1 is the one before motion styles (ADR-032), version 2 the one before usable copy
    // (ADR-037), version 3 the one before sample images (ADR-038), version 4 the one before its
    // menu (ADR-039).
    for (const version of [1, 2, 3, 4, 99]) {
      expect(errorOf(() => systemTemplateForRef({ ...start, version }))).toMatchObject({
        status: 409,
        code: 'template_changed',
        title: 'Mẫu “Ưu đãi dịch vụ nha khoa” đã có phiên bản mới (v5)',
        context: { currentVersion: 4 },
      });
    }
  });

  it('answers 404 for an unknown template, before its version', () => {
    expect(
      errorOf(() => systemTemplateForRef({ ...start, templateId: 'khong-co-mau', version: 1 }))
        .status,
    ).toBe(404);
  });
});

describe('templateComposition', () => {
  it('builds the parsed composition with the section ids it is given', () => {
    const composition = templateComposition(
      systemTemplateOrNotFound('spa-dat-lich'),
      previewSectionIds(),
    );
    expect(compositionSchema.parse(composition)).toEqual(composition);
    // The template's motion style comes along, in the parsed composition (ADR-032).
    expect(composition.motion?.style).toBe('luxe');
    expect(composition.sections.map((section) => section.id)).toEqual(
      composition.sections.map((_section, index) => `preview${String(index + 1).padStart(5, '0')}`),
    );
    for (const section of composition.sections) {
      expect(sectionIdSchema.safeParse(section.id).success).toBe(true);
    }
  });
});
