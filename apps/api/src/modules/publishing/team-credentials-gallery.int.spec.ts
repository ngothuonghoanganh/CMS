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

/**
 * Team, credentials and gallery (ADR-038, milestone 2): saved, checked, published and served like
 * any section. A rating waits for its source before it can be published.
 */
describe('team, credentials and gallery sections', () => {
  let t: TestApp;
  let client: TestClient;
  let visitor: TestClient;
  let site: Site;

  beforeAll(async () => {
    t = await createTestApp(
      'plp_test_team_credentials',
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

  it('refuses to publish a rating without its source, and publishes it with one', async () => {
    const slug = uniqueSlug('giay-phep');
    const page = await createPage(client, site.id, { slug });
    const id = nextSectionId('cred');
    const credentials = (changes: Record<string, unknown>) =>
      filled(sampleSection('credentials', 'badges', id), {
        'items.0.issuer': 'Sở Y tế TP.HCM',
        'items.0.year': 2021,
        rating: '4,9/5',
        ...changes,
      });
    const draft = (section: SectionInstance) => ({
      slug,
      composition: composition([heroSection(), section]),
      seo: cleanSeo(),
    });

    const saved = await replaceDraft(client, site.id, page.page.id, draft(credentials({})));
    expect(saved.checks.blocking).toEqual([
      expect.objectContaining({
        code: 'required_field_empty',
        title: 'Section “Giấy phép & chứng nhận” chưa có nguồn của điểm',
        target: { kind: 'section', sectionId: id, fieldPath: 'ratingSource' },
      }),
    ]);
    const body = await currentPublishBody(client, site.id, page.page.id);
    const refused = await publishRequest(client, site.id, page.page.id, body).expect(422);
    const problem = problemSchema.parse(refused.body);
    expect(problem.code).toBe('publish_blocked');
    expect(checksResultSchema.parse(problem.context?.['checks']).blocking).toHaveLength(1);

    const fixed = await replaceDraft(
      client,
      site.id,
      page.page.id,
      draft(credentials({ ratingSource: '1.200 đánh giá trên Google' })),
    );
    expect(fixed.checks.blocking).toEqual([]);
    await publish(client, site.id, page.page.id);
    const data = await resolvePage(slug);
    expect(data.page.composition.sections[1]?.content).toMatchObject({
      rating: '4,9/5',
      ratingSource: '1.200 đánh giá trên Google',
      items: [
        expect.objectContaining({ issuer: 'Sở Y tế TP.HCM', year: 2021 }),
        expect.objectContaining({ name: 'Chứng nhận chất lượng' }),
      ],
    });
  });

  it('keeps a team to 12 people and a gallery to 3 to 12 photos', async () => {
    const slug = uniqueSlug('doi-ngu');
    const page = await createPage(client, site.id, { slug });
    const team = sampleSection('team', 'cards', nextSectionId('team'));
    const person = (team.content as { items: unknown[] }).items[0];
    const tooMany = filled(team, { items: Array.from({ length: 13 }, () => person) });
    const gallery = sampleSection('gallery', 'grid', nextSectionId('gall'));
    const tooFew = filled(gallery, {
      items: (gallery.content as { items: unknown[] }).items.slice(0, 2),
    });
    for (const section of [tooMany, tooFew]) {
      await client
        .put(`/sites/${site.id}/pages/${page.page.id}/draft`, {
          baseRevision: page.draft.revision,
          slug,
          composition: composition([heroSection(), section]),
          seo: cleanSeo(),
        })
        .expect(422);
    }
  });
});
