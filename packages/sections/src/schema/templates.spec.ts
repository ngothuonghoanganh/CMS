import {
  compositionSchema,
  isMarketplaceItemId,
  MARKETPLACE_ITEM_ID_PREFIX,
  pageGoalIds,
  type SectionInstance,
  systemTemplateIdSchema,
  templateDesignStyles,
  templateIndustries,
  type ThemePresetId,
} from '@plp/contracts';
import { describe, expect, it } from 'vitest';
import { pageStyleSchemes } from './blueprints.js';
import { riskyClaimsIn } from './claims.js';
import { getAtPath } from './paths.js';
import {
  collectLeaves,
  getSectionDefinition,
  getVariant,
  parseComposition,
  samplePathsOf,
  validateComposition,
} from './registry.js';
import {
  buildCompositionFromTemplate,
  findSystemTemplate,
  systemTemplates,
  templateHasForm,
  templateSampleImageIds,
  templateSections,
} from './templates.js';
import { isSampleAssetId } from './sample-images.js';

function idGenerator(prefix = 'tpl'): () => string {
  let next = 0;
  return () => {
    next += 1;
    return `${prefix}${String(next).padStart(8, '0')}`;
  };
}

function templateOf(id: string) {
  const template = findSystemTemplate(id);
  if (!template) {
    throw new Error(`No system template "${id}"`);
  }
  return template;
}

function build(id: string) {
  return buildCompositionFromTemplate(templateOf(id), idGenerator());
}

function only(sections: readonly SectionInstance[], type: SectionInstance['type']) {
  const matches = sections.filter((section) => section.type === type);
  const first = matches[0];
  if (matches.length !== 1 || !first) {
    throw new Error(`Expected exactly one "${type}" section, found ${matches.length}`);
  }
  return first;
}

const ids = systemTemplates.map((template) => template.id);

/** The Hero variants that show a sample image (TP8; background since the fixes after TP9). */
const WITH_SAMPLE_IMAGE: ReadonlySet<string> = new Set(['split', 'background']);

/** How the copy of earlier versions told the user what to write ("Một hai câu về…", "Ghi rõ…"). */
const INSTRUCTION =
  /^(Một hai câu|Một câu|Ghi rõ|Ghi |Nêu |Giải thích|Mô tả|Giới thiệu ngắn|Cho biết|Nói rõ|Tóm tắt|Tên )/u;

/** Every text a visitor reads on the section, buttons included. */
function visibleTexts(section: SectionInstance): string[] {
  const texts: string[] = [];
  for (const leaf of collectLeaves(section)) {
    const text =
      leaf.field.kind === 'text'
        ? leaf.value
        : leaf.field.kind === 'cta'
          ? getAtPath(leaf.value, 'label')
          : '';
    if (typeof text === 'string' && text !== '') {
      texts.push(text);
    }
  }
  return texts;
}

describe('the system catalog', () => {
  it('has 43 templates with stable, unique ids and names', () => {
    expect(systemTemplates).toHaveLength(43);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(systemTemplates.map((template) => template.name)).size).toBe(ids.length);
    for (const template of systemTemplates) {
      expect(systemTemplateIdSchema.safeParse(template.id).success, template.id).toBe(true);
      expect(Number.isInteger(template.version) && template.version > 0).toBe(true);
      expect(template.updatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(template.updatedOn))).toBe(false);
      for (const text of [template.name, template.description, template.details]) {
        expect(text.trim()).not.toBe('');
      }
    }
  });

  it('never takes an id of the marketplace, so one path segment names either (ADR-036)', () => {
    for (const id of ids) {
      expect(id.startsWith(MARKETPLACE_ITEM_ID_PREFIX), id).toBe(false);
      expect(isMarketplaceItemId(id), id).toBe(false);
    }
  });

  it('covers every goal and every industry of the filter (ADR-037)', () => {
    expect(new Set(systemTemplates.map((template) => template.goal))).toEqual(new Set(pageGoalIds));
    expect(new Set(systemTemplates.map((template) => template.industry))).toEqual(
      new Set(templateIndustries),
    );
  });

  it('finds a template by its id only', () => {
    expect(findSystemTemplate('nha-khoa-uu-dai')?.name).toBe('Ưu đãi dịch vụ nha khoa');
    expect(findSystemTemplate('khong-co-mau')).toBeUndefined();
    expect(findSystemTemplate('')).toBeUndefined();
  });
});

describe.each(ids)('template "%s"', (id) => {
  it('parses with the registry exactly as built, with only its section types and variants', () => {
    const composition = build(id);
    expect(compositionSchema.safeParse(composition).success).toBe(true);
    expect(validateComposition(composition)).toEqual([]);
    const parsed = parseComposition(composition);
    expect(parsed.success).toBe(true);
    // Nothing the schemas do not know: the stored draft is the template as written.
    expect(parsed.success ? parsed.composition : null).toEqual(composition);
    for (const section of composition.sections) {
      expect(getVariant(getSectionDefinition(section.type), section.variant)).toBeDefined();
    }
  });

  it('opens with the navigation bar, ends with the footer and gives each section a fresh id', () => {
    const composition = build(id);
    expect(composition.sections[0]?.type).toBe('navbar');
    expect(composition.sections.at(-1)?.type).toBe('footer');
    const sectionIds = composition.sections.map((section) => section.id);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    expect(sectionIds[0]).toBe('tpl00000001');
    // Another draft from the same template gets other ids.
    const again = buildCompositionFromTemplate(templateOf(id), idGenerator('new'));
    expect(again.sections.map((section) => section.id)).not.toEqual(sectionIds);
  });

  it('marks every text as sample text, the hidden fields of its variants included', () => {
    for (const section of build(id).sections) {
      expect(section.samplePaths).toEqual(samplePathsOf(section));
      for (const leaf of collectLeaves(section, { includeHidden: true })) {
        if (leaf.field.kind === 'text' && typeof leaf.value === 'string' && leaf.value !== '') {
          expect(section.samplePaths, `${section.type} ${leaf.path}`).toContain(leaf.path);
        }
        if (leaf.field.kind === 'cta' && getAtPath(leaf.value, 'label') !== '') {
          expect(section.samplePaths, `${section.type} ${leaf.path}`).toContain(
            `${leaf.path}.label`,
          );
        }
      }
    }
  });

  it('shows sample images only in a split or background Hero, each marked as sample; other frames are empty', () => {
    const template = templateOf(id);
    for (const section of build(id).sections) {
      for (const leaf of collectLeaves(section, { includeHidden: true })) {
        if (leaf.field.kind !== 'image') {
          continue;
        }
        const assetId = getAtPath(leaf.value, 'assetId');
        const where = `${section.type} ${leaf.path}`;
        if (
          section.type === 'hero' &&
          WITH_SAMPLE_IMAGE.has(section.variant) &&
          leaf.path === 'image'
        ) {
          expect(isSampleAssetId(typeof assetId === 'string' ? assetId : null), where).toBe(true);
          expect(getAtPath(leaf.value, 'alt'), where).not.toBe('');
          expect(section.samplePaths, where).toContain('image');
        } else {
          expect(assetId, where).toBeNull();
        }
      }
    }
    const heroIndex = template.sections.findIndex((section) => section.type === 'hero');
    const imageIds = templateSampleImageIds(template);
    expect(imageIds.filter((imageId) => imageId !== null)).toHaveLength(
      WITH_SAMPLE_IMAGE.has(template.sections[heroIndex]?.variant ?? '') ? 1 : 0,
    );
  });

  it('colors its sections with its style, and lists them as the outline and thumbnail', () => {
    const template = templateOf(id);
    const composition = build(id);
    const outline = templateSections(template);
    expect(
      outline.map(({ type, variant, colorScheme }) => ({ type, variant, colorScheme })),
    ).toEqual(
      composition.sections.map(({ type, variant, colorScheme }) => ({
        type,
        variant,
        colorScheme,
      })),
    );
    expect(composition.sections.map((section) => section.colorScheme)).toEqual(
      pageStyleSchemes(
        template.style,
        composition.sections.map((section) => section.type),
      ),
    );
    for (const item of outline) {
      expect(item.label.trim()).not.toBe('');
    }
  });

  it('leads its buttons to the form, or else to the call and Zalo buttons', () => {
    const { sections } = build(id);
    const hasForm = sections.some((section) => section.type === 'lead_form');
    expect(templateHasForm(templateOf(id))).toBe(hasForm);
    const target = only(sections, hasForm ? 'lead_form' : 'quick_contact');
    const link = { kind: 'section', sectionId: target.id };
    expect(getAtPath(only(sections, 'hero').content, 'primaryCta.link')).toEqual(link);
    expect(getAtPath(only(sections, 'navbar').content, 'cta.link')).toEqual(link);
    // So does the button of a call-to-action band (ADR-037), and of an offer (TP9).
    for (const band of sections.filter((section) => ['cta_band', 'offer'].includes(section.type))) {
      expect(getAtPath(band.content, 'cta.link')).toEqual(link);
    }
  });

  it('leads every menu item to a section of the page, never back to the bar (ADR-039)', () => {
    const { sections } = build(id);
    const navbar = only(sections, 'navbar');
    const links = getAtPath(navbar.content, 'links');
    const menu = templateOf(id).sections[0]?.menu ?? [];
    expect(Array.isArray(links) ? links.length : 0).toBe(menu.length);
    menu.forEach((item, index) => {
      const sectionId = getAtPath(navbar.content, `links.${index}.link.link.sectionId`);
      const target = sections.find((section) => section.id === sectionId);
      expect(target?.type, item.label).toBe(item.target);
      expect(target?.id).not.toBe(navbar.id);
    });
  });

  it('writes copy a business can keep: no instruction, no restricted wording (ADR-037)', () => {
    for (const section of build(id).sections) {
      for (const text of visibleTexts(section)) {
        expect(text, `${section.type}: ${text}`).not.toMatch(INSTRUCTION);
        expect(riskyClaimsIn(text), `${section.type}: ${text}`).toEqual([]);
      }
    }
  });

  it('never puts words in a customer’s mouth: a testimonial waits for real ones', () => {
    for (const section of build(id).sections.filter((item) => item.type === 'testimonials')) {
      const items = getAtPath(section.content, 'items');
      expect(Array.isArray(items) && items.length > 0).toBe(true);
      for (const item of Array.isArray(items) ? items : []) {
        expect(getAtPath(item, 'quote')).toMatch(
          /^\[Cảm nhận thật của .+, đăng khi đã được đồng ý\]$/,
        );
        expect(getAtPath(item, 'name')).toMatch(/^\[.+\]$/);
      }
    }
  });
});

describe('templates of medicine and beauty', () => {
  it('show no before and after photos: the law restricts them there (ADR-037)', () => {
    for (const template of systemTemplates) {
      if (template.industry === 'dental_health' || template.industry === 'spa_beauty') {
        expect(
          template.sections.map((section) => section.type),
          template.id,
        ).not.toContain('before_after');
      }
    }
  });
});

describe('the board’s template', () => {
  it('“Ưu đãi dịch vụ nha khoa” follows board 18: offer, doctors, reviews, FAQ, form', () => {
    const template = templateOf('nha-khoa-uu-dai');
    expect(templateSections(template).map((section) => section.label)).toEqual([
      'Thanh điều hướng · menu · nút đặt lịch',
      'Hero · ưu đãi và nút đặt lịch',
      'Lợi ích · 3 lý do chọn phòng khám',
      'Giới thiệu bác sĩ',
      'Cảm nhận khách hàng',
      'Câu hỏi thường gặp',
      'Form đăng ký tư vấn',
      'Chân trang · địa chỉ, giờ mở cửa',
    ]);
    expect(template.goal).toBe('lead');
    expect(template.industry).toBe('dental_health');
  });
});

describe('design styles (ADR-038)', () => {
  const THEME_OF = {
    vietnam: null,
    japan: 'washi',
    korea: 'blush',
    china: 'lucky_red',
    nordic: 'nordic',
    america: 'manifesto',
    latin_mideast: 'sunlit',
  } as const satisfies Record<(typeof templateDesignStyles)[number], ThemePresetId | null>;

  it('gives each national style two templates, drawn with its own theme', () => {
    for (const style of templateDesignStyles) {
      const ofStyle = systemTemplates.filter((template) => template.designStyle === style);
      const theme = THEME_OF[style];
      if (theme === null) {
        // The 19 templates of wave A (ADR-037) keep the themes they were drawn with; the 12 of
        // wave B (TP9) use the themes of milestone 1.
        expect(ofStyle, style).toHaveLength(31);
        continue;
      }
      expect(
        ofStyle.map((template) => template.themePresetId),
        style,
      ).toEqual([theme, theme]);
    }
  });

  it('shows every variant of milestone 1 in at least one template', () => {
    const used = new Set(
      systemTemplates.flatMap((template) =>
        template.sections.map((section) => `${section.type}:${section.variant}`),
      ),
    );
    for (const variant of [
      'hero:statement',
      'benefits:bento',
      'benefits:problems',
      'stats:big',
      'testimonials:story',
      'navbar:announcement',
      'quick_contact:sticky_bar',
      'footer:legal',
    ]) {
      expect(used, variant).toContain(variant);
    }
  });

  it('gives fifteen templates a menu: in a bar, around a centered logo or under a strip', () => {
    const variants = systemTemplates.map((template) => template.sections[0]?.variant);
    expect(variants.filter((variant) => variant === 'menu')).toHaveLength(8);
    expect(variants.filter((variant) => variant === 'centered')).toHaveLength(5);
    expect(variants.filter((variant) => variant === 'info_strip')).toHaveLength(2);
    // No template has a Hero "Ảnh nền" yet, so none lies see-through over one (ADR-039).
    expect(variants).not.toContain('overlay');
  });

  it('resolves the nth section of a type for a menu item, and none past the last', () => {
    const template = {
      style: 'calm' as const,
      motion: 'none' as const,
      sections: [
        {
          type: 'navbar' as const,
          variant: 'menu',
          label: 'Thanh',
          menu: [
            { label: 'Hai', target: 'faq' as const, nth: 2 },
            { label: 'Ba', target: 'faq' as const, nth: 3 },
          ],
        },
        { type: 'faq' as const, variant: 'accordion', label: 'Một' },
        { type: 'faq' as const, variant: 'accordion', label: 'Hai' },
        { type: 'footer' as const, variant: 'basic', label: 'Chân trang' },
      ],
    };
    const { sections } = buildCompositionFromTemplate(template, idGenerator());
    const navbar = only(sections, 'navbar');
    expect(getAtPath(navbar.content, 'links.0.link.link.sectionId')).toBe(sections[2]?.id);
    expect(getAtPath(navbar.content, 'links.1.link.link.sectionId')).toBe('');
  });

  it('names who answers for a clinic in its legal footer', () => {
    const footer = only(build('phong-kham-dong-y').sections, 'footer');
    expect(footer.variant).toBe('legal');
    for (const path of ['legalName', 'taxCode', 'license', 'responsible']) {
      expect(getAtPath(footer.content, path), path).toMatch(/^\[.+\]$/);
    }
  });
});

describe('wave B (ADR-038, TP9)', () => {
  /** The table of milestone 2: each template, its industry, goal and theme. */
  const WAVE_B = [
    ['nieng-rang-tra-gop', 'dental_health', 'promo', 'porcelain'],
    ['phong-kham-minh-bach', 'dental_health', 'lead', 'porcelain'],
    ['spa-trai-nghiem-dau', 'spa_beauty', 'lead', 'terracotta'],
    ['spa-uu-dai-mua', 'spa_beauty', 'promo', 'gold_night'],
    ['noi-that-bao-gia-tron-goi', 'interior_construction', 'lead', 'editorial'],
    ['nha-mau-tham-quan', 'interior_construction', 'event', 'editorial'],
    ['o-to-lai-thu-bao-gia', 'automotive', 'lead', 'steel'],
    ['bat-dong-san-bang-gia', 'real_estate', 'lead', 'gold_night'],
    ['kiem-tra-trinh-do', 'education', 'lead', 'porcelain'],
    ['phong-tap-tap-thu', 'fitness', 'promo', 'steel'],
    ['dien-mat-troi-khao-sat', 'home_services', 'lead', 'mint'],
    ['nha-hang-dat-ban', 'food_beverage', 'product', 'terracotta'],
  ] as const;

  it('adds the twelve templates of the table, in the Vietnamese style, after wave A', () => {
    expect(ids.slice(-WAVE_B.length)).toEqual(WAVE_B.map(([id]) => id));
    for (const [id, industry, goal, theme] of WAVE_B) {
      expect(templateOf(id), id).toMatchObject({
        industry,
        goal,
        themePresetId: theme,
        designStyle: 'vietnam',
      });
    }
  });

  it('uses every section type of TP7, and a Hero with a background photo', () => {
    const used = new Set(
      WAVE_B.flatMap(([id]) => templateOf(id).sections.map((section) => section.type)),
    );
    for (const type of [
      'offer',
      'pricing',
      'location',
      'team',
      'credentials',
      'gallery',
    ] as const) {
      expect(used, type).toContain(type);
    }
    const heroes = WAVE_B.map(([id]) => only(build(id).sections, 'hero').variant);
    expect(heroes).toContain('background');
    // Every Hero of wave B shows a sample image, so no card or preview starts with an empty frame.
    for (const [id] of WAVE_B) {
      expect(
        templateSampleImageIds(templateOf(id)).filter((imageId) => imageId !== null),
        id,
      ).toHaveLength(1);
    }
  });

  it('puts the licence strip on the dental pages, and the total cost beside every instalment', () => {
    for (const id of ['nieng-rang-tra-gop', 'phong-kham-minh-bach']) {
      expect(only(build(id).sections, 'credentials').variant, id).toBe('license_strip');
    }
    for (const [id] of WAVE_B) {
      for (const section of build(id).sections) {
        if (section.type !== 'pricing' || section.variant !== 'installment') {
          continue;
        }
        const items = getAtPath(section.content, 'items');
        for (const item of Array.isArray(items) ? items : []) {
          expect(getAtPath(item, 'total'), id).toMatch(/^\[.+\]$/);
          expect(getAtPath(item, 'rate'), id).toMatch(/^\[.+\]$/);
        }
      }
    }
  });
});
