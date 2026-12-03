import {
  checksResultSchema,
  type PublicPageData,
  problemSchema,
  resolveResponseSchema,
  type SectionInstance,
  type Site,
} from '@plp/contracts';
import { setAtPath } from '@plp/sections/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/app.js';
import { signedUpClient, TestClient } from '../../../test/client.js';
import {
  cleanSeo,
  composition,
  heroSection,
  nextSectionId,
  sampleSection,
} from '../../../test/compositions.js';
import {
  createPage,
  currentPublishBody,
  publish,
  publishRequest,
  RecordingRevalidationClient,
  getPage,
  replaceDraft,
  uniqueSlug,
  withRevalidationRecorder,
} from '../../../test/pages.js';
import { createSite } from '../../../test/resources.js';

/** A section's sample content with `changes` applied at content paths, no sample markers. */
function filled(section: SectionInstance, changes: Record<string, unknown>): SectionInstance {
  let content = section.content;
  for (const [path, value] of Object.entries(changes)) {
    content = setAtPath(content, path, value);
  }
  return { ...section, content, samplePaths: [] };
}

const LINKED_CTA = {
  label: 'Đặt lịch',
  link: { kind: 'url', url: 'https://example.com/dat-lich' },
};
const MAPS = 'https://maps.app.goo.gl/abc123';

/**
 * Offer, pricing and location (ADR-038, milestone 2): saved, checked, published and served like
 * any section. An installment needs its total cost, an offer past its deadline warns, and a map
 * link is Google Maps or nothing.
 */
describe('offer, pricing and location sections', () => {
  let t: TestApp;
  let client: TestClient;
  let visitor: TestClient;
  let site: Site;

  beforeAll(async () => {
    t = await createTestApp(
      'plp_test_offer_pricing',
      withRevalidationRecorder(new RecordingRevalidationClient()),
    );
    const owner = await signedUpClient(t.app);
    client = owner.client;
    site = await createSite(client, owner.workspaceId, { name: 'Nha khoa Smile Care' });
    visitor = new TestClient(t.app);
  });

  afterAll(async () => {
    await t.close();
  });

  /** Saves a draft on top of the current revision and expects `status`. */
  async function saveDraftExpecting(
    pageId: string,
    draft: { slug: string; composition: unknown; seo: unknown },
    status: number,
  ) {
    const detail = await getPage(client, site.id, pageId);
    return client
      .put(`/sites/${site.id}/pages/${pageId}/draft`, {
        baseRevision: detail.draft.revision,
        ...draft,
      })
      .expect(status);
  }

  async function resolvePage(slug: string): Promise<PublicPageData> {
    const response = await visitor
      .get(`/public/sites/${site.subdomain}/resolve?path=${slug}`)
      .expect(200);
    const resolved = resolveResponseSchema.parse(response.body);
    if (resolved.kind !== 'page') {
      throw new Error(`Expected a page at "${slug}", got a redirect`);
    }
    return resolved.data;
  }

  it('refuses to publish an installment without its total cost', async () => {
    const slug = uniqueSlug('tra-gop');
    const page = await createPage(client, site.id, { slug });
    const plan = filled(sampleSection('pricing', 'installment', nextSectionId('pric')), {
      'items.0.total': '15.000.000đ',
      'items.1.total': '29.000.000đ',
    });
    const saved = await replaceDraft(client, site.id, page.page.id, {
      slug,
      composition: composition([heroSection(), plan]),
      seo: cleanSeo(),
    });
    expect(saved.checks.blocking).toEqual([
      expect.objectContaining({
        code: 'required_field_empty',
        title: 'Gói 3 trong section “Bảng giá” chưa có tổng chi phí',
        target: { kind: 'section', sectionId: plan.id, fieldPath: 'items.2.total' },
      }),
    ]);
    const body = await currentPublishBody(client, site.id, page.page.id);
    const refused = await publishRequest(client, site.id, page.page.id, body).expect(422);
    const problem = problemSchema.parse(refused.body);
    expect(problem.code).toBe('publish_blocked');
    expect(checksResultSchema.parse(problem.context?.['checks']).blocking).toHaveLength(1);
  });

  it('warns about an offer past its deadline, and publishes it once acknowledged', async () => {
    const slug = uniqueSlug('uu-dai-cu');
    const page = await createPage(client, site.id, { slug });
    const offer = filled(sampleSection('offer', 'deadline', nextSectionId('offr')), {
      deadline: '2020-01-31',
      cta: LINKED_CTA,
    });
    const saved = await replaceDraft(client, site.id, page.page.id, {
      slug,
      composition: composition([heroSection(), offer]),
      seo: cleanSeo(),
    });
    expect(saved.checks.blocking).toEqual([]);
    expect(saved.checks.warnings).toEqual([
      expect.objectContaining({
        code: 'offer_expired',
        title: 'Ưu đãi ở section “Ưu đãi” đã hết hạn ngày 31/01/2020',
        target: { kind: 'section', sectionId: offer.id, fieldPath: 'deadline' },
      }),
    ]);
    await publish(client, site.id, page.page.id);
    const data = await resolvePage(slug);
    expect(data.page.composition.sections[1]?.content).toMatchObject({ deadline: '2020-01-31' });
  });

  it('refuses a map link that is not Google Maps, and serves one that is', async () => {
    const slug = uniqueSlug('dia-chi');
    const page = await createPage(client, site.id, { slug });
    const place = (url: string) =>
      filled(sampleSection('location', 'map_hours', nextSectionId('locn')), {
        'items.0.address': '12 Lê Lợi, Quận 1, TP.HCM',
        'items.0.directions': { label: 'Chỉ đường', link: { kind: 'url', url } },
      });
    const draft = (section: SectionInstance) => ({
      slug,
      composition: composition([heroSection(), section]),
      seo: cleanSeo(),
    });
    const refused = await saveDraftExpecting(
      page.page.id,
      draft(place('https://example.com/ban-do')),
      422,
    );
    expect(problemSchema.parse(refused.body).issues?.[0]?.message).toBe(
      'Link bản đồ phải là link https của Google Maps',
    );

    const saved = await replaceDraft(client, site.id, page.page.id, draft(place(MAPS)));
    expect(saved.checks.blocking).toEqual([]);
    await publish(client, site.id, page.page.id);
    const data = await resolvePage(slug);
    expect(data.page.composition.sections[1]?.content).toMatchObject({
      items: [
        expect.objectContaining({
          directions: { label: 'Chỉ đường', link: { kind: 'url', url: MAPS } },
        }),
      ],
    });
  });

  it('keeps the number of places a whole number in range', async () => {
    const slug = uniqueSlug('so-suat');
    const page = await createPage(client, site.id, { slug });
    const offer = (slots: unknown) =>
      filled(sampleSection('offer', 'slots', nextSectionId('offr')), { slots, cta: LINKED_CTA });
    for (const slots of [0, 2.5, 10000, '20']) {
      await saveDraftExpecting(
        page.page.id,
        { slug, composition: composition([heroSection(), offer(slots)]), seo: cleanSeo() },
        422,
      );
    }
    const saved = await replaceDraft(client, site.id, page.page.id, {
      slug,
      composition: composition([heroSection(), offer(20)]),
      seo: cleanSeo(),
    });
    expect(saved.checks.blocking).toEqual([]);
  });
});
