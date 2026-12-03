import {
  type CheckItem,
  checksResultSchema,
  type Composition,
  MAX_SECTIONS,
  type SectionInstance,
  type Seo,
} from '@plp/contracts';
import { setAtPath } from '@plp/sections/schema';
import { describe, expect, it } from 'vitest';
import {
  cleanSeo,
  composition,
  heroSection,
  leadFormSection,
  sampleSection,
} from '../../../../test/compositions.js';
import {
  type ChecksInput,
  evaluateChecks,
  type LivePageRef,
  PASSED_CHECK_TITLES,
  type SiteAddressCheck,
} from './checks.js';
import type { LeadCaptureGap } from './lead-capture.js';

const PAGE_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const OTHER_PAGE_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const ASSET_ID = 'cccccccccccccccccccccccc';
const MISSING_ASSET_ID = 'dddddddddddddddddddddddd';
/** 12:00 on 3 December 2026 in Vietnam. */
const NOW = new Date('2026-12-03T05:00:00.000Z');

function run(
  sections: SectionInstance[] | Composition,
  options: {
    slug?: string;
    seo?: Seo;
    otherLivePages?: LivePageRef[];
    assets?: string[];
    revision?: number;
    leadCaptureGaps?: LeadCaptureGap[];
    leadDestinationReady?: boolean;
    address?: SiteAddressCheck;
    now?: Date;
  } = {},
) {
  const input: ChecksInput = {
    revision: options.revision ?? 7,
    pageId: PAGE_ID,
    snapshot: {
      slug: options.slug ?? 'uu-dai',
      composition: Array.isArray(sections) ? composition(sections) : sections,
      seo: options.seo ?? cleanSeo(),
    },
    existingAssetIds: new Set(options.assets ?? [ASSET_ID]),
    otherLivePages: options.otherLivePages ?? [],
    leadCaptureGaps: options.leadCaptureGaps ?? [],
    leadDestinationReady: options.leadDestinationReady ?? true,
    address: options.address ?? { kind: 'default' },
    now: options.now ?? NOW,
  };
  return checksResultSchema.parse(evaluateChecks(input));
}

function codes(items: CheckItem[]): string[] {
  return items.map((item) => item.code);
}

function only(items: CheckItem[], code: CheckItem['code']): CheckItem {
  const found = items.filter((item) => item.code === code);
  expect(found).toHaveLength(1);
  const [item] = found;
  if (!item) {
    throw new Error(`No ${code}`);
  }
  return item;
}

describe('evaluateChecks: a clean draft', () => {
  it('has no finding, passes every group and carries the revision', () => {
    const result = run([heroSection()], { revision: 12 });
    expect(result.revision).toBe(12);
    expect(result.blocking).toEqual([]);
    expect(result.warnings).toEqual([]);
    // The policy link and the lead destination only matter on a page with a form.
    expect(result.passed.map((item) => item.title)).toEqual(
      Object.values(PASSED_CHECK_TITLES).filter(
        (title) =>
          title !== PASSED_CHECK_TITLES.privacy_policy &&
          title !== PASSED_CHECK_TITLES.lead_destination,
      ),
    );
    expect(result.passed.map((item) => item.title)).toEqual([
      'Tiêu đề SEO',
      'Mô tả SEO',
      'Đường dẫn hợp lệ, không trùng',
      'HTTPS hoạt động',
      'Tương phản màu đạt AA',
      'Liên kết nội bộ hoạt động',
      'Hiển thị tốt trên điện thoại',
      'Ảnh có mô tả',
      'Không còn nội dung mẫu',
    ]);
  });
});

describe('evaluateChecks: the primary address (board 05, ADR-006)', () => {
  function addressItems(address: SiteAddressCheck) {
    const result = run([heroSection()], { address });
    return {
      passed: result.passed
        .filter((item) => item.code === 'domain_verified' || item.code === 'https_active')
        .map((item) => item.title),
      order: result.passed.map((item) => item.code),
      findings: [...result.blocking, ...result.warnings],
    };
  }

  it('passes HTTPS on the default address, which the wildcard certificate covers', () => {
    expect(addressItems({ kind: 'default' }).passed).toEqual(['HTTPS hoạt động']);
  });

  it('passes the verified domain and HTTPS, after the slug, while the primary domain is active', () => {
    const { passed, order } = addressItems({
      kind: 'custom',
      hostname: 'go.smilecare.vn',
      active: true,
    });
    expect(passed).toEqual(['Tên miền go.smilecare.vn đã xác minh', 'HTTPS hoạt động']);
    expect(order.slice(0, 6)).toEqual([
      'seo_title',
      'seo_description',
      'slug_valid',
      'domain_verified',
      'https_active',
      'contrast_aa',
    ]);
  });

  it('leaves both out for a primary domain that does not work, with no finding either', () => {
    const { passed, findings } = addressItems({
      kind: 'custom',
      hostname: 'go.smilecare.vn',
      active: false,
    });
    expect(passed).toEqual([]);
    expect(findings).toEqual([]);
  });
});

describe('evaluateChecks: blocking', () => {
  it('reports an invalid section defensively and points at it', () => {
    const hero = { ...heroSection({ id: 'hero00000001' }), variant: 'khong-co' };
    const result = run([hero]);
    const item = only(result.blocking, 'composition_invalid');
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: null });
    expect(item.fingerprint).toBe(`composition_invalid:section:${hero.id}`);
    expect(item.title).toBe('Section “Hero” có dữ liệu không hợp lệ');
  });

  it('points an invalid content value at its field', () => {
    const hero = heroSection({ id: 'hero00000001' });
    const broken = { ...hero, content: { ...hero.content, heading: 42 } };
    const item = only(run([broken]).blocking, 'composition_invalid');
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'heading' });
  });

  it('reports a composition that cannot be read at page level', () => {
    const sections = Array.from({ length: MAX_SECTIONS + 1 }, () => heroSection());
    const result = run(sections);
    expect(codes(result.blocking)).toEqual(['composition_invalid']);
    expect(result.blocking[0]?.target).toEqual({ kind: 'page' });
  });

  it('reports an empty required text with the field and a readable place', () => {
    const hero = heroSection({ id: 'hero00000001', heading: '   ' });
    const item = only(run([hero]).blocking, 'required_field_empty');
    expect(item.title).toBe('Section “Hero” chưa có tiêu đề');
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'heading' });
    expect(item.fingerprint).toBe(`required_field_empty:section:${hero.id}:heading`);
  });

  it('names the list item of an empty required text', () => {
    const faq = sampleSection('faq', undefined, 'faqs00000001');
    const content = structuredClone(faq.content) as { items: { answer: string }[] };
    const second = content.items[1];
    if (!second) {
      throw new Error('FAQ sample has fewer than two items');
    }
    second.answer = '';
    const item = only(run([{ ...faq, content, samplePaths: [] }]).blocking, 'required_field_empty');
    expect(item.title).toBe('Câu hỏi 2 trong section “Câu hỏi thường gặp” chưa có trả lời');
    expect(item.target).toEqual({
      kind: 'section',
      sectionId: faq.id,
      fieldPath: 'items.1.answer',
    });
  });

  it('blocks a figure the business has not entered yet, item by item', () => {
    const stats = sampleSection('stats', undefined, 'stat00000001');
    const missing = run([stats]).blocking.filter((item) => item.code === 'required_field_empty');
    expect(missing.map((item) => item.target)).toEqual(
      [0, 1, 2].map((index) => ({
        kind: 'section',
        sectionId: stats.id,
        fieldPath: `items.${index}.value`,
      })),
    );
    const filled = setAtPath(
      stats,
      'content.items',
      ['15', '8.000+', '4,9/5'].map((value) => ({ value, label: 'nhãn' })),
    );
    expect(run([filled]).blocking.filter((item) => item.code === 'required_field_empty')).toEqual(
      [],
    );
  });

  it('requires the label and the link of a required button', () => {
    const noLabel = heroSection({ id: 'hero00000001', ctaLabel: '' });
    const labelItem = run([noLabel]).blocking.find(
      (item) => item.target.kind === 'section' && item.target.fieldPath === 'primaryCta.label',
    );
    expect(labelItem?.code).toBe('required_field_empty');
    expect(labelItem?.title).toBe('Nút chính ở section “Hero” chưa có chữ trên nút');

    const noLink = heroSection({ id: 'hero00000002', ctaLink: { kind: 'none' } });
    const linkItem = only(run([noLink]).blocking, 'required_field_empty');
    expect(linkItem.target).toEqual({
      kind: 'section',
      sectionId: noLink.id,
      fieldPath: 'primaryCta.link',
    });
    expect(linkItem.title).toBe('Nút “Đặt lịch tư vấn” ở section “Hero” chưa có nơi đưa tới');
  });

  it('requires a link for an optional button only when it is used', () => {
    const used = heroSection({
      secondaryLabel: 'Gọi ngay',
      secondaryLink: { kind: 'phone', phone: '' },
    });
    expect(only(run([used]).blocking, 'required_field_empty').target).toMatchObject({
      fieldPath: 'secondaryCta.link',
    });
    const unused = heroSection({ secondaryLabel: '', secondaryLink: { kind: 'none' } });
    expect(run([unused]).blocking).toEqual([]);
  });

  it('skips fields the variant hides', () => {
    const centered = heroSection({
      variant: 'centered',
      secondaryLabel: 'Ẩn đi',
      secondaryLink: { kind: 'none' },
      image: { assetId: MISSING_ASSET_ID, alt: '', decorative: false },
    });
    const result = run([{ ...centered, samplePaths: ['secondaryCta.label'] }]);
    expect(result.blocking).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('blocks a button that leads to a section no longer on the page', () => {
    const target = sampleSection('faq', undefined, 'faqs00000001');
    const linked = heroSection({ ctaLink: { kind: 'section', sectionId: 'faqs00000001' } });
    expect(run([linked, { ...target, samplePaths: [] }]).blocking).toEqual([]);
    const item = only(run([linked]).blocking, 'section_link_broken');
    expect(item.title).toBe('Nút “Đặt lịch tư vấn” ở section “Hero” trỏ tới section đã bị xóa');
  });

  it('blocks an image whose asset is not in the site', () => {
    const hero = heroSection({
      id: 'hero00000001',
      image: { assetId: MISSING_ASSET_ID, alt: 'Ảnh', decorative: false },
    });
    const item = only(run([hero]).blocking, 'asset_missing');
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'image' });
    expect(item.title).toBe('Ảnh ở section “Hero” không còn trong thư viện');
  });

  it('blocks a share image whose asset is not in the site', () => {
    const item = only(
      run([heroSection()], { seo: cleanSeo({ shareImageAssetId: MISSING_ASSET_ID }) }).blocking,
      'asset_missing',
    );
    expect(item.target).toEqual({ kind: 'seo', field: 'shareImage' });
    expect(
      run([heroSection()], { seo: cleanSeo({ shareImageAssetId: ASSET_ID }) }).blocking,
    ).toEqual([]);
  });

  it.each([
    ['Uu-Dai', 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang'],
    ['api', 'Đường dẫn này được hệ thống giữ lại'],
  ])('blocks the invalid slug %s', (slug, message) => {
    const item = only(run([heroSection()], { slug }).blocking, 'slug_invalid');
    expect(item.target).toEqual({ kind: 'slug' });
    expect(item.description).toBe(message);
  });

  it('blocks a slug another page is live at, and only that', () => {
    const live: LivePageRef[] = [
      { id: OTHER_PAGE_ID, title: 'Khuyến mãi tháng 10', slug: 'uu-dai' },
    ];
    const item = only(run([heroSection()], { otherLivePages: live }).blocking, 'slug_taken');
    expect(item.title).toBe('Đường dẫn /uu-dai đang được trang “Khuyến mãi tháng 10” dùng');
    expect(item.fingerprint).toBe('slug_taken:slug');
    expect(run([heroSection()], { otherLivePages: live, slug: 'uu-dai-2' }).blocking).toEqual([]);
  });

  it('blocks a page with no section visible on a device group', () => {
    const desktopOnly = { ...heroSection(), visibility: { desktop: true, mobile: false } };
    expect(codes(run([desktopOnly]).blocking)).toEqual(['no_visible_section_mobile']);
    const mobileOnly = { ...heroSection(), visibility: { desktop: false, mobile: true } };
    expect(codes(run([mobileOnly]).blocking)).toEqual(['no_visible_section_desktop']);
  });

  it('blocks an empty page on both device groups', () => {
    const result = run([]);
    expect(codes(result.blocking)).toEqual([
      'no_visible_section_desktop',
      'no_visible_section_mobile',
    ]);
    expect(result.blocking.every((item) => item.target.kind === 'page')).toBe(true);
    expect(result.passed.map((item) => item.code)).not.toContain('mobile_visible');
  });
});

describe('evaluateChecks: warnings', () => {
  it('warns about an image without description, like the board', () => {
    const hero = heroSection({
      id: 'hero00000001',
      image: { assetId: ASSET_ID, alt: ' ', decorative: false },
    });
    const result = run([hero]);
    expect(result.blocking).toEqual([]);
    const item = only(result.warnings, 'image_alt_missing');
    expect(item.title).toBe('Ảnh Hero chưa có mô tả');
    expect(item.description).toBe(
      'Người dùng trình đọc màn hình và công cụ tìm kiếm không biết ảnh nói gì.',
    );
    expect(item.fingerprint).toBe(`image_alt_missing:section:${hero.id}:image`);
    expect(result.passed.map((passed) => passed.code)).not.toContain('images_described');
  });

  it('accepts a described or decorative image', () => {
    for (const image of [
      { assetId: ASSET_ID, alt: 'Phòng khám', decorative: false },
      { assetId: ASSET_ID, alt: '', decorative: true },
    ]) {
      expect(run([heroSection({ image })]).warnings).toEqual([]);
    }
  });

  it('names the list item of an image without description', () => {
    const benefits = sampleSection('benefits', 'alternate', 'bene00000001');
    const content = structuredClone(benefits.content) as {
      items: { image: { assetId: string | null } }[];
    };
    const first = content.items[0];
    if (!first) {
      throw new Error('Benefits sample has no item');
    }
    first.image.assetId = ASSET_ID;
    const item = only(
      run([heroSection(), { ...benefits, content, samplePaths: [] }]).warnings,
      'image_alt_missing',
    );
    expect(item.title).toBe('Ảnh của Lợi ích 1 trong section “Lợi ích” chưa có mô tả');
    expect(item.target).toMatchObject({ fieldPath: 'items.0.image' });
  });

  it('warns once per section with sample text, counting visible fields only', () => {
    const hero = heroSection({ id: 'hero00000001' });
    const sampled = { ...hero, samplePaths: ['heading', 'subheading', 'image.alt'] };
    const item = only(run([sampled]).warnings, 'sample_content');
    expect(item.title).toBe('Section “Hero” còn nội dung mẫu');
    expect(item.description).toBe('Còn 2 đoạn chữ mẫu chưa được thay bằng nội dung thật.');
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'heading' });
    expect(item.fingerprint).toBe(`sample_content:section:${hero.id}`);
  });

  it('counts the sample images a section shows with its sample text (ADR-038)', () => {
    const hero = heroSection({ id: 'hero00000001' });
    const both = only(
      run([{ ...hero, samplePaths: ['image', 'heading'] }]).warnings,
      'sample_content',
    );
    expect(both.description).toBe(
      'Còn 1 đoạn chữ mẫu và 1 ảnh mẫu chưa được thay bằng nội dung thật.',
    );
    expect(both.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'image' });
    const image = only(run([{ ...hero, samplePaths: ['image'] }]).warnings, 'sample_content');
    expect(image.description).toBe('Còn 1 ảnh mẫu chưa được thay bằng ảnh thật.');
    // A centered Hero hides its image: nothing left to replace.
    const centered = heroSection({ id: 'hero00000002', variant: 'centered' });
    expect(
      run([{ ...centered, samplePaths: ['image'] }]).warnings.filter(
        (item) => item.code === 'sample_content',
      ),
    ).toEqual([]);
  });

  it('keeps the sample-content fingerprint when the count changes', () => {
    const hero = heroSection({ id: 'hero00000001' });
    const two = only(
      run([{ ...hero, samplePaths: ['heading', 'subheading'] }]).warnings,
      'sample_content',
    );
    const one = only(run([{ ...hero, samplePaths: ['subheading'] }]).warnings, 'sample_content');
    expect(one.fingerprint).toBe(two.fingerprint);
  });

  it('warns once per section with sentences the AI wrote to review (ADR-031)', () => {
    const hero = heroSection({ id: 'hero00000001' });
    // `secondaryCta` is a button, its text at ".label"; `image.alt` is no text field of the panel.
    const flagged = { ...hero, reviewPaths: ['subheading', 'primaryCta.label', 'image.alt'] };
    const item = only(run([flagged]).warnings, 'ai_review');
    expect(item.title).toBe('Câu do AI viết cần kiểm tra trong section “Hero”');
    expect(item.description).toBe(
      '2 câu nêu số liệu, giá hay cam kết. Kiểm tra lại cho đúng sự thật trước khi xuất bản.',
    );
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'subheading' });
    expect(item.fingerprint).toBe(`ai_review:section:${hero.id}`);
    // Like sample text, a field the variant hides is not reviewed on the page.
    const centered = { ...flagged, variant: 'centered', reviewPaths: ['secondaryCta.label'] };
    expect(codes(run([centered]).warnings)).not.toContain('ai_review');
    expect(run([hero]).warnings).toEqual([]);
  });

  it('warns once per section with wording advertising law restricts (ADR-037)', () => {
    const hero = heroSection({
      id: 'hero00000001',
      heading: 'Nha khoa uy tín nhất Quận 3',
      ctaLabel: 'Cam kết hoàn tiền 100%',
    });
    const flagged = setAtPath(hero, 'content.subheading', 'Niềng không đau, uy tín nhất, số 1.');
    const item = only(run([flagged]).warnings, 'claim_review');
    expect(item.title).toBe('Section “Hero” có câu quảng cáo cần kiểm tra');
    // Three phrases at most, each once, in the order of the fields.
    expect(item.description).toMatch(/^Có “uy tín nhất”, “không đau”, “số 1”\. Luật Quảng cáo/);
    expect(item.target).toEqual({ kind: 'section', sectionId: hero.id, fieldPath: 'heading' });
    expect(item.fingerprint).toBe(`claim_review:section:${hero.id}`);
    // The button text alone is enough, and the target points at its label.
    const button = only(
      run([heroSection({ id: 'hero00000002', ctaLabel: 'Cam kết hoàn tiền' })]).warnings,
      'claim_review',
    );
    expect(button.target).toMatchObject({ fieldPath: 'primaryCta.label' });
    // A field the variant hides is not on the page.
    const centered = heroSection({
      id: 'hero00000003',
      variant: 'centered',
      secondaryLabel: 'Số 1 Sài Gòn',
    });
    expect(codes(run([centered]).warnings)).not.toContain('claim_review');
    expect(run([heroSection()]).warnings).toEqual([]);
  });

  it('warns about a missing or long SEO title and description', () => {
    expect(
      codes(run([heroSection()], { seo: cleanSeo({ title: '', description: '' }) }).warnings),
    ).toEqual(['seo_title_missing', 'seo_description_missing']);
    const long = run([heroSection()], {
      seo: cleanSeo({ title: 'a'.repeat(61), description: 'b'.repeat(161) }),
    });
    expect(codes(long.warnings)).toEqual(['seo_title_too_long', 'seo_description_too_long']);
    expect(long.warnings.map((item) => item.target)).toEqual([
      { kind: 'seo', field: 'title' },
      { kind: 'seo', field: 'description' },
    ]);
    expect(
      run([heroSection()], {
        seo: cleanSeo({ title: 'a'.repeat(60), description: 'b'.repeat(160) }),
      }).warnings,
    ).toEqual([]);
    expect(long.passed.map((item) => item.code)).not.toContain('seo_title');
    expect(long.passed.map((item) => item.code)).not.toContain('seo_description');
  });

  it('warns about a button that leads to a page that is not live', () => {
    const linked = heroSection({ ctaLink: { kind: 'page', pageId: OTHER_PAGE_ID } });
    const item = only(run([linked]).warnings, 'page_link_not_live');
    expect(item.title).toBe('Nút “Đặt lịch tư vấn” ở section “Hero” trỏ tới trang chưa live');
    const live = [{ id: OTHER_PAGE_ID, title: 'Bảng giá', slug: 'bang-gia' }];
    expect(run([linked], { otherLivePages: live }).warnings).toEqual([]);
  });

  it('does not warn about a button that leads to the page itself', () => {
    const self = heroSection({ ctaLink: { kind: 'page', pageId: PAGE_ID } });
    expect(run([self]).warnings).toEqual([]);
  });

  it('warns about a section hidden on every device', () => {
    const hidden = {
      ...heroSection({ id: 'hero00000002' }),
      visibility: { desktop: false, mobile: false },
    };
    const result = run([heroSection(), hidden]);
    const item = only(result.warnings, 'section_hidden_everywhere');
    expect(item.target).toEqual({ kind: 'section', sectionId: hidden.id, fieldPath: null });
    expect(item.title).toBe('Section “Hero” đang ẩn trên mọi thiết bị');
  });
});

describe('evaluateChecks: lead form', () => {
  const form = leadFormSection({ id: 'form00000001' });

  it('blocks a form while the site misses consent settings, pointing at the settings', () => {
    const result = run([heroSection(), form], { leadCaptureGaps: ['privacy', 'consent'] });
    const item = only(result.blocking, 'consent_not_configured');
    expect(item).toMatchObject({
      title: 'Form đăng ký chưa có nội dung đồng ý',
      description:
        'Chủ sở hữu hoặc Quản trị của workspace cần nhập đơn vị thu thập dữ liệu và link chính sách quyền riêng tư, rồi lưu nội dung đồng ý ở mục “Dữ liệu & đồng ý”.',
      target: { kind: 'privacy', sectionId: 'form00000001' },
      fingerprint: 'consent_not_configured:privacy:form00000001',
    });
    expect(result.passed.map((passed) => passed.code)).not.toContain('privacy_policy');
  });

  it('says what is still missing', () => {
    expect(
      only(run([form], { leadCaptureGaps: ['privacy'] }).blocking, 'consent_not_configured')
        .description,
    ).toBe(
      'Chủ sở hữu hoặc Quản trị của workspace cần nhập đơn vị thu thập dữ liệu và link chính sách quyền riêng tư ở mục “Dữ liệu & đồng ý”.',
    );
    expect(
      only(run([form], { leadCaptureGaps: ['consent'] }).blocking, 'consent_not_configured')
        .description,
    ).toBe(
      'Chủ sở hữu hoặc Quản trị của workspace cần lưu nội dung đồng ý ở mục “Dữ liệu & đồng ý”.',
    );
  });

  it('passes the policy check once the settings are complete', () => {
    const result = run([heroSection(), form]);
    expect(result.blocking).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.passed.map((passed) => passed.title)).toContain(
      'Có liên kết chính sách quyền riêng tư',
    );
  });

  it('ignores missing settings on a page without a form', () => {
    const result = run([heroSection()], { leadCaptureGaps: ['privacy', 'consent'] });
    expect(result.blocking).toEqual([]);
  });

  it('blocks a form until a confirmed address receives its leads (ADR-018)', () => {
    const result = run([heroSection(), form], { leadDestinationReady: false });
    expect(only(result.blocking, 'lead_destination_missing')).toMatchObject({
      title: 'Form đăng ký chưa có nơi nhận lead',
      description:
        'Khách gửi form sẽ không đến được ai. Thêm ít nhất một email nhận lead và bấm xác nhận trong thư gửi tới email đó.',
      target: { kind: 'lead_recipients', sectionId: 'form00000001' },
      fingerprint: 'lead_destination_missing:lead_recipients:form00000001',
    });
    expect(result.passed.map((passed) => passed.code)).not.toContain('lead_destination');
    expect(run([heroSection(), form]).passed.map((passed) => passed.title)).toContain(
      'Có nơi nhận lead',
    );
  });

  it('needs no address on a page without a form', () => {
    const result = run([heroSection()], { leadDestinationReady: false });
    expect(result.blocking).toEqual([]);
    expect(result.passed.map((passed) => passed.code)).not.toContain('lead_destination');
  });
});

describe('evaluateChecks: sections of the 2026-11-02 cards (ADR-007)', () => {
  /** A section's sample content with `changes` applied at content paths, no sample markers. */
  function filled(
    type: 'logos' | 'before_after' | 'quick_contact' | 'benefits',
    variant: string,
    id: string,
    changes: Record<string, unknown> = {},
  ): SectionInstance {
    const section = sampleSection(type, variant, id);
    let content = section.content;
    for (const [path, value] of Object.entries(changes)) {
      content = setAtPath(content, path, value);
    }
    return { ...section, content, samplePaths: [] };
  }

  const described = (alt: string) => ({ assetId: ASSET_ID, alt, decorative: false });

  it('blocks every partner logo without an image, and warns about one without a name', () => {
    const logos = filled('logos', 'row', 'logo00000001');
    const missing = run([heroSection(), logos]).blocking;
    expect(codes(missing)).toEqual(Array.from({ length: 4 }, () => 'required_field_empty'));
    expect(missing[1]?.title).toBe('Đối tác 2 trong section “Logo đối tác” chưa có logo');
    expect(missing[1]?.target).toEqual({
      kind: 'section',
      sectionId: logos.id,
      fieldPath: 'items.1.image',
    });

    const unnamed = filled('logos', 'row', 'logo00000001', {
      'items.0.image': described('Bệnh viện Hòa Bình'),
      'items.1.image': described(''),
      'items.2.image': described('Trường Đại học Y'),
      'items.3.image': { assetId: ASSET_ID, alt: '', decorative: true },
    });
    const result = run([heroSection(), unnamed]);
    expect(result.blocking).toEqual([]);
    const warning = only(result.warnings, 'image_alt_missing');
    expect(warning.title).toBe(
      'Logo của Đối tác 2 trong section “Logo đối tác” chưa có tên đối tác',
    );
    expect(warning.target).toMatchObject({ fieldPath: 'items.1.image' });
  });

  it('blocks a before and after missing a photo or a caption, and warns about a missing alt', () => {
    const pair = filled('before_after', 'side_by_side', 'pair00000001', { afterCaption: ' ' });
    const missing = run([pair]).blocking;
    expect(missing.map((item) => item.title)).toEqual([
      'Section “Trước & sau” chưa có ảnh trước',
      'Section “Trước & sau” chưa có ảnh sau',
      'Section “Trước & sau” chưa có chú thích ảnh sau',
    ]);
    expect(missing.map((item) => item.target)).toEqual(
      ['beforeImage', 'afterImage', 'afterCaption'].map((fieldPath) => ({
        kind: 'section',
        sectionId: pair.id,
        fieldPath,
      })),
    );

    const photos = filled('before_after', 'side_by_side', 'pair00000001', {
      beforeImage: described('Răng trước khi niềng'),
      afterImage: { assetId: MISSING_ASSET_ID, alt: '', decorative: false },
    });
    expect(codes(run([photos]).blocking)).toEqual(['asset_missing']);
    const undescribed = filled('before_after', 'side_by_side', 'pair00000001', {
      beforeImage: described(''),
      afterImage: described('Răng sau 12 tháng'),
    });
    const result = run([undescribed]);
    expect(result.blocking).toEqual([]);
    expect(only(result.warnings, 'image_alt_missing').title).toBe(
      'Ảnh trước của section “Trước & sau” chưa có mô tả',
    );
  });

  it('asks a quick contact button for its number, not for somewhere to lead', () => {
    const quick = filled('quick_contact', 'buttons', 'quick0000001');
    const result = run([quick]);
    expect(result.blocking.map((item) => [item.title, item.description, item.target])).toEqual([
      [
        'Nút “Gọi ngay” ở section “Gọi / Zalo nhanh” chưa có số điện thoại',
        'Nhập số điện thoại mà khách gọi tới khi bấm nút.',
        { kind: 'section', sectionId: quick.id, fieldPath: 'call.link' },
      ],
      [
        'Nút “Nhắn Zalo” ở section “Gọi / Zalo nhanh” chưa có số Zalo',
        'Nhập số điện thoại Zalo mà khách nhắn tới khi bấm nút.',
        { kind: 'section', sectionId: quick.id, fieldPath: 'zalo.link' },
      ],
    ]);
  });

  it('blocks a quick contact without any button, and passes with either one', () => {
    const none = filled('quick_contact', 'buttons', 'quick0000001', {
      'call.label': '',
      'zalo.label': ' ',
    });
    const item = only(run([none]).blocking, 'required_field_empty');
    expect(item.title).toBe('Section “Gọi / Zalo nhanh” chưa có nút nào');
    expect(item.description).toBe(
      'Điền chữ trên nút cho nút gọi điện hoặc nút Zalo trước khi xuất bản.',
    );
    expect(item.target).toEqual({ kind: 'section', sectionId: none.id, fieldPath: 'call.label' });

    const callOnly = filled('quick_contact', 'buttons', 'quick0000001', {
      'call.link': { kind: 'phone', phone: '0901 234 567' },
      'zalo.label': '',
    });
    const zaloOnly = filled('quick_contact', 'buttons', 'quick0000001', {
      'call.label': '',
      'zalo.link': { kind: 'zalo', phone: '0901234567' },
    });
    expect(run([callOnly]).blocking).toEqual([]);
    expect(run([zaloOnly]).blocking).toEqual([]);
  });

  it('checks the steps of a process without the icons and images the variant hides', () => {
    const steps = filled('benefits', 'steps', 'step00000001', {
      'items.0.image': { assetId: MISSING_ASSET_ID, alt: '', decorative: false },
      'items.1.title': '',
    });
    const item = only(run([steps]).blocking, 'required_field_empty');
    expect(item.title).toBe('Bước 2 trong section “Lợi ích” chưa có tiêu đề');
    expect(codes(run([steps]).warnings)).toEqual([]);
  });
});

describe('evaluateChecks: offer, pricing and location (ADR-038)', () => {
  function section(type: SectionInstance['type'], variant: string, id: string): SectionInstance {
    return { ...sampleSection(type, variant, id), samplePaths: [] };
  }

  function change(target: SectionInstance, changes: Record<string, unknown>): SectionInstance {
    let content = target.content;
    for (const [path, value] of Object.entries(changes)) {
      content = setAtPath(content, path, value);
    }
    return { ...target, content };
  }

  const LINKED = { label: 'Nhận ưu đãi', link: { kind: 'url', url: 'https://example.com' } };

  it('needs the deadline of "Có hạn chót" and the places of "Số suất có hạn"', () => {
    const deadline = change(section('offer', 'deadline', 'offr00000001'), { cta: LINKED });
    expect(run([deadline]).blocking.map((item) => item.title)).toEqual([
      'Section “Ưu đãi” chưa có hạn chót',
    ]);
    const slots = change(section('offer', 'slots', 'offr00000002'), { cta: LINKED });
    expect(run([slots]).blocking.map((item) => item.title)).toEqual([
      'Section “Ưu đãi” chưa có số suất còn lại',
    ]);
    expect(run([change(slots, { slots: 20 })]).blocking).toEqual([]);
    // A card has neither, and asks for neither.
    expect(
      run([change(section('offer', 'card', 'offr00000003'), { cta: LINKED })]).blocking,
    ).toEqual([]);
  });

  it('warns about an offer past its deadline, from midnight in Vietnam', () => {
    const offer = change(section('offer', 'deadline', 'offr00000001'), {
      cta: LINKED,
      deadline: '2026-12-02',
    });
    const warning = only(run([offer]).warnings, 'offer_expired');
    expect(warning.title).toBe('Ưu đãi ở section “Ưu đãi” đã hết hạn ngày 02/12/2026');
    expect(warning.target).toEqual({
      kind: 'section',
      sectionId: offer.id,
      fieldPath: 'deadline',
    });
    const lastMinute = new Date('2026-12-02T16:59:59.000Z');
    expect(codes(run([offer], { now: lastMinute }).warnings)).not.toContain('offer_expired');
    // Only "Có hạn chót" shows its deadline.
    expect(codes(run([{ ...offer, variant: 'card' }]).warnings)).not.toContain('offer_expired');
  });

  it('blocks an installment without its total cost', () => {
    let plan = section('pricing', 'installment', 'pric00000001');
    const missing = run([plan]).blocking;
    expect(missing.map((item) => item.title)).toEqual([
      'Gói 1 trong section “Bảng giá” chưa có tổng chi phí',
      'Gói 2 trong section “Bảng giá” chưa có tổng chi phí',
      'Gói 3 trong section “Bảng giá” chưa có tổng chi phí',
    ]);
    plan = change(plan, {
      'items.0.total': '15.000.000đ',
      'items.1.total': '29.000.000đ',
      'items.2.total': '45.000.000đ',
    });
    expect(run([plan]).blocking).toEqual([]);
    // Plans side by side state no installment.
    expect(run([{ ...section('pricing', 'tiers', 'pric00000002') }]).blocking).toEqual([]);
  });

  it('reads prices for wording advertising law restricts', () => {
    const plan = change(section('pricing', 'list', 'pric00000001'), {
      'items.0.price': 'Rẻ nhất 99.000đ',
    });
    expect(codes(run([plan]).warnings)).toContain('claim_review');
  });

  it('needs the address of every place', () => {
    const branches = section('location', 'branches', 'locn00000001');
    expect(run([branches]).blocking.map((item) => item.title)).toEqual([
      'Địa điểm 1 trong section “Địa điểm” chưa có địa chỉ',
      'Địa điểm 2 trong section “Địa điểm” chưa có địa chỉ',
    ]);
  });
});

describe('evaluateChecks: team, credentials and gallery (ADR-038)', () => {
  function section(type: SectionInstance['type'], variant: string, id: string): SectionInstance {
    return { ...sampleSection(type, variant, id), samplePaths: [] };
  }

  function change(target: SectionInstance, changes: Record<string, unknown>): SectionInstance {
    let content = target.content;
    for (const [path, value] of Object.entries(changes)) {
      content = setAtPath(content, path, value);
    }
    return { ...target, content };
  }

  it('blocks a rating without its source, and asks nothing without a rating', () => {
    const badges = section('credentials', 'badges', 'cred00000001');
    expect(run([badges]).blocking).toEqual([]);
    const rated = change(badges, { rating: '4,9/5' });
    const blocked = only(run([rated]).blocking, 'required_field_empty');
    expect(blocked.title).toBe('Section “Giấy phép & chứng nhận” chưa có nguồn của điểm');
    expect(blocked.target).toEqual({
      kind: 'section',
      sectionId: rated.id,
      fieldPath: 'ratingSource',
    });
    expect(run([change(rated, { ratingSource: '1.200 đánh giá trên Google' })]).blocking).toEqual(
      [],
    );
  });

  it('needs the name of every person and every licence', () => {
    const team = change(section('team', 'cards', 'team00000001'), { 'items.1.name': '' });
    expect(run([team]).blocking.map((item) => item.title)).toEqual([
      'Người 2 trong section “Đội ngũ” chưa có họ và tên',
    ]);
  });

  it('needs every photo of a gallery', () => {
    const gallery = section('gallery', 'carousel', 'gall00000001');
    expect(codes(run([gallery]).blocking)).toEqual(
      Array.from({ length: 6 }, () => 'required_field_empty'),
    );
  });
});

describe('evaluateChecks: fingerprints', () => {
  it('are stable across evaluations and unique within one result', () => {
    const sections = [
      heroSection({
        id: 'hero00000001',
        heading: '',
        image: { assetId: ASSET_ID, alt: '', decorative: false },
      }),
      { ...sampleSection('benefits', undefined, 'bene00000001') },
    ];
    const first = run(sections, { seo: cleanSeo({ title: '' }) });
    const second = run(structuredClone(sections), { seo: cleanSeo({ title: '' }) });
    const fingerprints = [...first.blocking, ...first.warnings].map((item) => item.fingerprint);
    expect(fingerprints).toEqual(
      [...second.blocking, ...second.warnings].map((item) => item.fingerprint),
    );
    expect(new Set(fingerprints).size).toBe(fingerprints.length);
    for (const item of [...first.blocking, ...first.warnings]) {
      expect(item.fingerprint.startsWith(`${item.code}:`)).toBe(true);
    }
  });
});
