import {
  assetListResponseSchema,
  type CreatePageRequest,
  imageRefSchema,
  pageDetailResponseSchema,
  type Site,
  templateCompositionResponseSchema,
  templateDetailSchema,
  templateListResponseSchema,
} from '@plp/contracts';
import {
  findSystemTemplate,
  isSampleAssetId,
  sampleImage,
  sampleImages,
} from '@plp/sections/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { signedUpClient, type TestClient } from '../../../test/client.js';
import { uniqueSlug } from '../../../test/pages.js';
import { createSite } from '../../../test/resources.js';
import { ASSET_STORAGE, type AssetStorage } from '../assets/asset-storage.js';
import { SampleImageLibrary } from './sample-image-library.js';

/** Its Hero is split: it shows the dental sample image. */
const TEMPLATE_ID = 'nha-khoa-uu-dai';
const VERSION = findSystemTemplate(TEMPLATE_ID)?.version ?? 0;
const DENTAL = sampleImage('nha-khoa');

function fromTemplate(): CreatePageRequest {
  return {
    title: 'Ưu đãi tẩy trắng răng',
    slug: uniqueSlug('mau'),
    start: { kind: 'template', source: 'system', templateId: TEMPLATE_ID, version: VERSION },
  };
}

function heroImage(sections: readonly { type: string; content: Record<string, unknown> }[]) {
  return imageRefSchema.parse(sections.find((section) => section.type === 'hero')?.content.image);
}

/**
 * The sample images of the system templates (ADR-038, TP8): stored when the API starts, shown by
 * the library's previews, and copied into a site as its own assets when a page takes a template.
 */
describe('sample images of the system templates', () => {
  let t: TestApp;
  let owner: TestClient;
  let workspaceId: string;
  let site: Site;
  let storage: AssetStorage;

  beforeAll(async () => {
    t = await createTestApp('plp_test_sample_images');
    ({ client: owner, workspaceId } = await signedUpClient(t.app));
    site = await createSite(owner, workspaceId, { name: 'Nha khoa Smile Care' });
    storage = t.app.get<AssetStorage>(ASSET_STORAGE);
  });

  afterAll(async () => {
    await t.close();
  });

  async function assetsOfSite() {
    const response = await owner.get(`/sites/${site.id}/assets`).expect(200);
    return assetListResponseSchema.parse(response.body).items;
  }

  it('are in the storage once the API has started, as WebP under public/system/samples/', async () => {
    const records = t.app.get(SampleImageLibrary).records();
    expect(records).toHaveLength(sampleImages.length);
    for (const record of records) {
      expect(record.storageKey).toMatch(/^public\/system\/samples\/[a-z0-9-]+-[0-9a-f]{12}\.webp$/);
      expect(record.mimeType).toBe('image/webp');
      expect(await storage.exists(record.storageKey)).toBe(true);
    }
    const response = await fetch(storage.publicUrl(records[0]?.storageKey ?? ''));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/webp');
  });

  it('show in the library: the Hero band of the card and the preview load them', async () => {
    const list = templateListResponseSchema.parse(
      (await owner.get(`/workspaces/${workspaceId}/templates`).expect(200)).body,
    );
    const card = list.items.find((item) => item.id === TEMPLATE_ID);
    const hero = card?.sections.find((section) => section.type === 'hero');
    expect(hero?.image).toMatchObject({ width: 1200, height: 900 });
    expect(hero?.image?.url).toMatch(/\/public\/system\/samples\/nha-khoa-[0-9a-f]{12}\.webp$/);

    const detail = templateDetailSchema.parse(
      (await owner.get(`/workspaces/${workspaceId}/templates/${TEMPLATE_ID}`).expect(200)).body,
    );
    expect(heroImage(detail.composition.sections)).toEqual(DENTAL);
    expect(Object.keys(detail.images)).toEqual([DENTAL.assetId]);
    expect(detail.images[DENTAL.assetId ?? '']?.url).toBe(hero?.image?.url);
  });

  it('become the site’s own assets when a page is made from the template, still marked as sample', async () => {
    const before = await assetsOfSite();
    const first = pageDetailResponseSchema.parse(
      (await owner.post(`/sites/${site.id}/pages`, fromTemplate()).expect(201)).body,
    );
    const second = pageDetailResponseSchema.parse(
      (await owner.post(`/sites/${site.id}/pages`, fromTemplate()).expect(201)).body,
    );
    const images = [first, second].map((page) => heroImage(page.draft.composition.sections));
    for (const image of images) {
      expect(isSampleAssetId(image.assetId)).toBe(false);
      expect(image).toMatchObject({ alt: DENTAL.alt, decorative: false });
    }
    // Every page gets its own copy: deleting one never takes another's image.
    expect(images[0]?.assetId).not.toBe(images[1]?.assetId);

    const added = (await assetsOfSite()).filter(
      (asset) => !before.some((existing) => existing.id === asset.id),
    );
    expect(added.map((asset) => asset.id).sort()).toEqual(
      images.map((image) => image.assetId).sort(),
    );
    for (const asset of added) {
      expect(asset).toMatchObject({
        siteId: site.id,
        mimeType: 'image/webp',
        width: 1200,
        height: 900,
        alt: DENTAL.alt,
      });
      expect((await fetch(asset.url)).status).toBe(200);
    }

    const hero = first.draft.composition.sections.find((section) => section.type === 'hero');
    expect(hero?.samplePaths).toContain('image');
    const warning = first.checks.warnings.find(
      (item) =>
        item.code === 'sample_content' &&
        item.target.kind === 'section' &&
        item.target.sectionId === hero?.id,
    );
    expect(warning?.description).toMatch(/và 1 ảnh mẫu chưa được thay/);
  });

  it('are copied too when the editor applies the template to a draft', async () => {
    const page = pageDetailResponseSchema.parse(
      (
        await owner
          .post(`/sites/${site.id}/pages`, {
            title: 'Trang trắng',
            slug: uniqueSlug('trang'),
            start: { kind: 'blank' },
          })
          .expect(201)
      ).body,
    );
    const response = templateCompositionResponseSchema.parse(
      (
        await owner
          .post(`/sites/${site.id}/pages/${page.page.id}/template-composition`, {
            source: 'system',
            templateId: TEMPLATE_ID,
            version: VERSION,
          })
          .expect(200)
      ).body,
    );
    const image = heroImage(response.composition.sections);
    expect(response.assets.map((asset) => asset.id)).toEqual([image.assetId]);
    expect(
      response.composition.sections.find((section) => section.type === 'hero')?.samplePaths,
    ).toContain('image');
  });
});
