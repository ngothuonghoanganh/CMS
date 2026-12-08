// @vitest-environment jsdom
import {
  type Composition,
  DEFAULT_PAGE_MOTION,
  type SectionInstance,
  type SectionType,
} from '@plp/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { setAtPath } from '../../schema/paths.js';
import { createSectionInstance, validateComposition } from '../../schema/registry.js';
import { navbarContentSchema, navbarOverlayActive } from '../../schema/sections/navbar.js';
import type { RenderContext } from '../context.js';
import { PageView } from '../PageView.js';
import navbarStyles from '../sections/Navbar.module.css';
import {
  currentSectionId,
  HEIGHT_PROPERTY,
  READY_ATTRIBUTE,
  SCROLLED_ATTRIBUTE,
  sectionIdOfHref,
  startNavbar,
} from './runtime.js';

const ASSET_ID = 'a1'.repeat(12);

let nextId = 0;
function section(type: SectionType, variant?: string): SectionInstance {
  nextId += 1;
  return createSectionInstance(type, variant, `nav${String(nextId).padStart(8, '0')}`);
}

function withContent(target: SectionInstance, path: string, value: unknown): SectionInstance {
  return { ...target, content: setAtPath(target.content, path, value) };
}

function ctx(mode: 'live' | 'edit' = 'live'): RenderContext {
  return {
    mode,
    site: { name: 'Smile Care', logo: null },
    images: { [ASSET_ID]: { url: 'https://cdn.example.com/p.webp', width: 1200, height: 800 } },
    pagePaths: {},
    leadCapture: null,
    ...(mode === 'edit' && { onTextChange: () => undefined }),
  };
}

/** A page whose navbar menu leads to its FAQ and its form. */
function page(variant: string, change: (navbar: SectionInstance) => SectionInstance = (n) => n) {
  const hero = section('hero');
  const faq = section('faq');
  const form = section('lead_form');
  let navbar = section('navbar', variant);
  navbar = withContent(navbar, 'links', [
    { link: { label: 'Hỏi đáp', link: { kind: 'section', sectionId: faq.id } } },
    { link: { label: 'Đặt lịch', link: { kind: 'section', sectionId: form.id } } },
    { link: { label: 'Chưa chọn', link: { kind: 'section', sectionId: '' } } },
  ]);
  const composition: Composition = {
    version: 1,
    motion: DEFAULT_PAGE_MOTION,
    sections: [change(navbar), hero, faq, form, section('footer')],
  };
  return { composition, faq, form };
}

function html(composition: Composition, mode: 'live' | 'edit' = 'live'): string {
  return renderToStaticMarkup(
    <PageView composition={composition} themePresetId="mint" ctx={ctx(mode)} />,
  );
}

function cls(name: string | undefined): string {
  if (!name) {
    throw new Error('Missing CSS Module class');
  }
  return name;
}

describe('navbar content (ADR-039)', () => {
  it('parses a stored bar without the new fields exactly as it was', () => {
    const stored = {
      brandText: 'Smile Care',
      showLogo: false,
      cta: { label: 'Đặt lịch', link: { kind: 'none' } },
    };
    expect(navbarContentSchema.parse(stored)).toEqual(stored);
  });

  it('lets a menu item lead only to a section of the page', () => {
    const item = (link: unknown) =>
      navbarContentSchema.safeParse({
        brandText: '',
        showLogo: true,
        cta: { label: '', link: { kind: 'none' } },
        links: [{ link: { label: 'Giá', link } }],
      }).success;
    expect(item({ kind: 'section', sectionId: 'abc' })).toBe(true);
    expect(item({ kind: 'url', url: 'https://example.com' })).toBe(false);
    expect(item({ kind: 'page', pageId: 'b2'.repeat(12) })).toBe(false);
  });

  it('needs two menu items in a menu layout, counting a missing list as none', () => {
    const navbar = section('navbar', 'menu');
    const { links: _links, ...withoutLinks } = navbar.content;
    const issues = validateComposition({
      version: 1,
      sections: [{ ...navbar, content: withoutLinks }],
    });
    expect(issues).toEqual([
      expect.objectContaining({ path: ['sections', 0, 'content', 'links'], code: 'too_small' }),
    ]);
    expect(
      validateComposition({ version: 1, sections: [section('navbar', 'info_strip')] }),
    ).toEqual([]);
  });
});

describe('navbar menu', () => {
  it('links each item to its section, leaves out an item with no target', () => {
    const { composition, faq, form } = page('menu');
    const live = html(composition);
    expect(live).toContain(`href="#section-${faq.id}"`);
    expect(live).toContain(`href="#section-${form.id}"`);
    expect(live).toMatch(/<span class="[^"]*">Chưa chọn<\/span>/);
    // One menu for wide screens and one for phones, each a list of links.
    expect(live.match(/<nav aria-label="Menu"/g)).toHaveLength(2);
    expect(live).toContain(cls(navbarStyles.chipsNav));
    expect(live).not.toContain(cls(navbarStyles.burger));
  });

  it('opens a ☰ menu without JavaScript when the owner chooses it', () => {
    const { composition } = page('menu', (navbar) => withContent(navbar, 'mobileMenu', 'burger'));
    const live = html(composition);
    expect(live).toMatch(new RegExp(`<details class="${cls(navbarStyles.burger)}"><summary`));
    expect(live).not.toContain(cls(navbarStyles.chipsNav));
  });

  it('splits the menu around the logo in “Logo giữa”', () => {
    const live = html(page('centered').composition);
    const desktop = live.slice(live.indexOf(cls(navbarStyles.desktopNav)));
    expect(desktop.slice(0, desktop.indexOf('</nav>')).match(/<ul/g)).toHaveLength(2);
  });

  it('keeps the menu labels editable on the canvas, with no links', () => {
    const edit = html(page('menu').composition, 'edit');
    expect(edit).toContain('data-content-path="links.0.link.label"');
    expect(edit).not.toContain('href="#section-');
  });

  it('draws the logo-and-button bars as before, with no menu', () => {
    const { composition } = page('logo-cta');
    expect(html(composition)).not.toContain('<nav');
  });

  it('shows hotline, hours and address above the bar in “Dải thông tin”', () => {
    const { composition } = page('info_strip', (navbar) =>
      withContent(withContent(navbar, 'hotline', '0901 234 567'), 'hours', '8:00–20:00'),
    );
    const live = html(composition);
    expect(live).toContain('href="tel:0901234567"');
    expect(live).toContain('8:00–20:00');
  });

  it('turns a call button into a phone icon on phones, only for a phone link', () => {
    const call = (link: unknown) =>
      html(
        page('menu', (navbar) =>
          withContent(withContent(navbar, 'phoneIcon', true), 'cta', { label: 'Gọi', link }),
        ).composition,
      );
    expect(call({ kind: 'phone', phone: '0901234567' })).toContain(cls(navbarStyles.phoneLabel));
    expect(call({ kind: 'section', sectionId: '' })).not.toContain(cls(navbarStyles.phoneLabel));
  });
});

describe('sticky and see-through bars', () => {
  it('sticks on live pages only, and runs the script only where it has work', () => {
    const sticky = page('logo-cta', (navbar) => withContent(navbar, 'sticky', true)).composition;
    expect(html(sticky)).toContain('data-navbar-sticky');
    expect(html(sticky)).toContain('data-navbar-root');
    expect(html(sticky, 'edit')).not.toContain('data-navbar-sticky');
    expect(html(sticky, 'edit')).not.toContain('data-navbar-root');
    expect(html(page('logo-cta').composition)).not.toContain('data-navbar-root');
    expect(html(page('menu').composition)).toContain('data-navbar-root');
  });

  it('lies over the next section only when it is a Hero “Ảnh nền” with a photo', () => {
    const hero = withContent(section('hero', 'background'), 'image.assetId', ASSET_ID);
    const navbar = section('navbar', 'overlay');
    const has = (assetId: string) => assetId === ASSET_ID;
    expect(navbarOverlayActive([navbar, hero], has)).toBe(true);
    expect(navbarOverlayActive([navbar, section('hero', 'background')], has)).toBe(false);
    expect(navbarOverlayActive([navbar, section('hero', 'split')], has)).toBe(false);
    expect(navbarOverlayActive([section('navbar', 'menu'), hero], has)).toBe(false);

    const composition: Composition = {
      version: 1,
      motion: DEFAULT_PAGE_MOTION,
      sections: [navbar, hero, section('footer')],
    };
    expect(html(composition)).toContain('data-navbar-overlay');
    expect(html(composition, 'edit')).not.toContain('data-navbar-overlay');
  });
});

describe('navbar runtime', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('reads the section of a menu link', () => {
    expect(sectionIdOfHref('#section-abc')).toBe('section-abc');
    expect(sectionIdOfHref('https://example.com')).toBeNull();
    expect(sectionIdOfHref(null)).toBeNull();
  });

  it('marks the last section whose top passed the line under the bar', () => {
    const tops = [
      { id: 'a', top: -400 },
      { id: 'b', top: 40 },
      { id: 'c', top: 600 },
    ];
    expect(currentSectionId(tops, 72)).toBe('b');
    expect(currentSectionId(tops, 10)).toBe('a');
    expect(currentSectionId([{ id: 'a', top: 300 }], 72)).toBeNull();
  });

  it('marks the link in view, the scrolled bar and its height, and stops cleanly', () => {
    const { composition, faq } = page('menu', (navbar) => withContent(navbar, 'sticky', true));
    document.body.innerHTML = html(composition);
    const root = document.querySelector<HTMLElement>('[data-navbar-root]');
    if (!root) {
      throw new Error('No navbar root');
    }
    const header = root.querySelector('header');
    if (!header) {
      throw new Error('No header');
    }
    const faqElement = document.getElementById(`section-${faq.id}`);
    header.getBoundingClientRect = () => ({ height: 64 }) as DOMRect;
    for (const element of document.querySelectorAll('section')) {
      element.getBoundingClientRect = () => ({ top: element === faqElement ? 20 : 900 }) as DOMRect;
    }
    Object.defineProperty(window, 'scrollY', { value: 300, configurable: true });
    const stop = startNavbar(root);
    expect(root.hasAttribute(READY_ATTRIBUTE)).toBe(true);
    expect(root.style.getPropertyValue(HEIGHT_PROPERTY)).toBe('64px');
    expect(header.hasAttribute(SCROLLED_ATTRIBUTE)).toBe(true);
    const current = [...root.querySelectorAll('a[aria-current="location"]')];
    expect(current.length).toBeGreaterThan(0);
    expect(current.every((link) => link.getAttribute('href') === `#section-${faq.id}`)).toBe(true);
    stop();
    expect(root.hasAttribute(READY_ATTRIBUTE)).toBe(false);
  });

  it('keeps the line under the full bar once the bar shrinks, where a menu link left its section', async () => {
    const { composition, faq } = page('menu', (navbar) => withContent(navbar, 'sticky', true));
    document.body.innerHTML = html(composition);
    const root = document.querySelector<HTMLElement>('[data-navbar-root]');
    const header = root?.querySelector('header');
    if (!root || !header) {
      throw new Error('No navbar');
    }
    const faqElement = document.getElementById(`section-${faq.id}`);
    let barHeight = 72;
    header.getBoundingClientRect = () => ({ height: barHeight }) as DOMRect;
    // The menu link scrolled the section to sit under the full bar (scroll-margin-top).
    for (const element of document.querySelectorAll('section')) {
      element.getBoundingClientRect = () => ({ top: element === faqElement ? 72 : 900 }) as DOMRect;
    }
    Object.defineProperty(window, 'scrollY', { value: 1700, configurable: true });
    const stop = startNavbar(root);
    expect(header.hasAttribute(SCROLLED_ATTRIBUTE)).toBe(true);
    barHeight = 58;
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(root.style.getPropertyValue(HEIGHT_PROPERTY)).toBe('72px');
    const current = [...root.querySelectorAll('a[aria-current="location"]')];
    expect(current.length).toBeGreaterThan(0);
    expect(current.every((link) => link.getAttribute('href') === `#section-${faq.id}`)).toBe(true);
    stop();
  });

  it('closes the ☰ menu when a link in it is chosen', () => {
    const { composition } = page('menu', (navbar) => withContent(navbar, 'mobileMenu', 'burger'));
    document.body.innerHTML = html(composition);
    const root = document.querySelector<HTMLElement>('[data-navbar-root]');
    const details = document.querySelector<HTMLDetailsElement>(
      `details.${cls(navbarStyles.burger)}`,
    );
    if (!root || !details) {
      throw new Error('No ☰ menu');
    }
    const stop = startNavbar(root);
    details.open = true;
    details.querySelector('a')?.click();
    expect(details.open).toBe(false);
    stop();
  });
});
