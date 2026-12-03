import { idSchema, imageRefSchema } from '@plp/contracts';
import { describe, expect, it } from 'vitest';
import { createSectionInstance, parseComposition, samplePathsOf } from './registry.js';
import {
  isSampleAssetId,
  sampleImage,
  sampleImageByAssetId,
  sampleImages,
} from './sample-images.js';

describe('sample images', () => {
  it('have unique kebab-case keys and fixed asset ids no upload can get', () => {
    expect(new Set(sampleImages.map((image) => image.key)).size).toBe(sampleImages.length);
    expect(new Set(sampleImages.map((image) => image.assetId)).size).toBe(sampleImages.length);
    for (const image of sampleImages) {
      expect(image.key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(idSchema.safeParse(image.assetId).success).toBe(true);
      // An ObjectId starts with its creation time: a zero one is never generated.
      expect(image.assetId.slice(0, 8)).toBe('00000000');
      expect(image.alt.trim()).not.toBe('');
      expect(sampleImageByAssetId(image.assetId)).toBe(image);
    }
  });

  it('give an image field a valid value with its description', () => {
    const ref = sampleImage('nha-khoa');
    expect(imageRefSchema.parse(ref)).toEqual(ref);
    expect(isSampleAssetId(ref.assetId)).toBe(true);
    expect(isSampleAssetId(null)).toBe(false);
    expect(isSampleAssetId('65f000000000000000000001')).toBe(false);
  });

  it('are sample content until the user picks another image', () => {
    const hero = createSectionInstance('hero', 'split', 'hero0001');
    const sampled = { ...hero, content: { ...hero.content, image: sampleImage('o-to') } };
    expect(samplePathsOf(sampled)).toContain('image');
    const own = {
      ...hero,
      content: {
        ...hero.content,
        image: { ...sampleImage('o-to'), assetId: '65f0a1b2c3d4e5f6a7b8c9d0' },
      },
    };
    expect(samplePathsOf(own)).not.toContain('image');
    // Once copied into the site, the mark stays: parsing keeps an image path.
    const parsed = parseComposition({ version: 1, sections: [{ ...own, samplePaths: ['image'] }] });
    expect(parsed.success && parsed.composition.sections[0]?.samplePaths).toEqual(['image']);
  });
});
