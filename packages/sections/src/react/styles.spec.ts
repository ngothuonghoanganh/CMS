// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Declarations by selector; rules inside @container blocks add to the top-level ones. */
function declarations(file: string): Map<string, string> {
  const css = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const bySelector = new Map<string, string>();
  for (const [, selectors = '', body = ''] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const selector of selectors.split(',').map((part) => part.trim())) {
      bySelector.set(selector, `${bySelector.get(selector) ?? ''}${body}`);
    }
  }
  return bySelector;
}

const frame = declarations('./frame.module.css');
const hero = declarations('./sections/Hero.module.css');
const leadForm = declarations('./sections/LeadForm.module.css');
const logos = declarations('./sections/Logos.module.css');

const motion = declarations('./motion/motion.module.css');

/** Every rule of the canvas frame, of the motion presets and of each section, by selector. */
const everyRule = [
  ...frame,
  ...motion,
  ...readdirSync(new URL('./sections/', import.meta.url))
    .filter((file) => file.endsWith('.module.css'))
    .flatMap((file) => [...declarations(`./sections/${file}`)]),
];

describe('placeholder of an empty text on the canvas', () => {
  it('draws the field name in a scheme text color at full opacity, slanted', () => {
    const placeholder = frame.get('.editable:empty::before') ?? '';
    // themes.spec holds these roles to AA on the background and the surface of every scheme.
    expect(placeholder).toMatch(/(?<![\w-])color:\s*var\(--plp-(heading|text|muted|link)\);/);
    expect(placeholder).toMatch(/(?<![\w-])font-style:\s*italic;/);
  });

  it('never fades a placeholder or its empty text, wherever it is drawn', () => {
    // An empty element passes its opacity on to its placeholder, so its rules count too.
    const empty = everyRule.filter(
      ([selector]) => selector.includes(':empty') && !selector.includes(':not(:empty)'),
    );
    expect(empty.length).toBeGreaterThanOrEqual(5);
    for (const [selector, body] of empty) {
      expect(body, selector).not.toMatch(/opacity|filter|color-mix|rgba|transparent/);
      for (const [, color = ''] of body.matchAll(/(?<![\w-])color:\s*([^;]+);/g)) {
        expect(color, selector).toMatch(/^(inherit|var\(--plp-(heading|text|muted|link)\))$/);
      }
    }
  });

  it('keeps the color of the text it stands for in a button and over a Hero photo', () => {
    expect(frame.get('.button .editable:empty::before') ?? '').toMatch(
      /(?<![\w-])color:\s*inherit;/,
    );
    for (const field of ['heading', 'subheading', 'eyebrow']) {
      expect(hero.get(`.overPhoto .${field}:empty::before`) ?? '').toMatch(
        /(?<![\w-])color:\s*inherit;/,
      );
    }
  });
});

describe('text colors', () => {
  // themes.spec holds these roles to AA on the background and the surface of every scheme, and the
  // text on a button to AA on the accent: a section drawing text in any other color escapes it.
  const CHECKED =
    /^(inherit|currentColor|var\(--plp-(heading|text|muted|link|danger|accent-text)\))$/;

  it('come from the scheme roles the theme test holds to AA', () => {
    const colors = everyRule.flatMap(([selector, body]) =>
      [...body.matchAll(/(?<![\w-])color:\s*([^;]+);/g)].map(([, value = '']) => ({
        selector,
        value: value.trim(),
      })),
    );
    expect(colors.length).toBeGreaterThanOrEqual(40);
    for (const { selector, value } of colors) {
      // Over a Hero photo the text is white on a dark overlay, at least 5.4:1 (Hero.module.css).
      // A see-through navbar lies over that same photo and overlay (ADR-039).
      if (
        (selector.startsWith('.overPhoto ') || selector.startsWith('[data-navbar-overlay] ')) &&
        value === '#ffffff'
      ) {
        continue;
      }
      expect(value, selector).toMatch(CHECKED);
    }
  });
});

describe('partner logos', () => {
  it('turn monochrome by CSS, leaving the uploaded files as they are', () => {
    expect(logos.get('.logo .image') ?? '').toMatch(/(?<![\w-])filter:\s*grayscale\(1\);/);
  });

  it('wrap onto more rows on a narrow page instead of scrolling sideways', () => {
    const list = logos.get('.logos') ?? '';
    expect(list).toMatch(/(?<![\w-])display:\s*flex;/);
    expect(list).toMatch(/(?<![\w-])flex-wrap:\s*wrap;/);
  });
});

describe('steps of a process', () => {
  it('say "Bước N:" to screen readers only, beside the drawn number', () => {
    const label = declarations('./sections/Benefits.module.css').get('.stepLabel') ?? '';
    expect(label).toMatch(/(?<![\w-])position:\s*absolute;/);
    expect(label).toMatch(/(?<![\w-])clip-path:\s*inset\(50%\);/);
    expect(label).toMatch(/(?<![\w-])overflow:\s*hidden;/);
  });
});

describe('send button of the lead form', () => {
  it('shows that a lead is on its way, since it stays enabled while sending', () => {
    const busy = leadForm.get(".submit[aria-busy='true']") ?? '';
    expect(busy).toMatch(/(?<![\w-])cursor:\s*progress;/);
    expect(busy).toMatch(/(?<![\w-])opacity:\s*0\.\d+;/);
  });
});

/** Every stylesheet the sections draw with: the frame, the motion presets and one per section. */
const STYLESHEETS = [
  './frame.module.css',
  './motion/motion.module.css',
  ...readdirSync(new URL('./sections/', import.meta.url))
    .filter((file) => file.endsWith('.module.css'))
    .map((file) => `./sections/${file}`),
];

/** The condition of each `@container` or `@media` block of a stylesheet, with the rules in it. */
function conditionalBlocks(file: string): { condition: string; rules: string }[] {
  const css = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/@(?:container|media)\s+([^{]+)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)].map(
    ([, condition = '', rules = '']) => ({ condition: condition.trim(), rules }),
  );
}

describe('device breakpoints', () => {
  // `max-width: 767px` and `min-width: 768px` leave a gap: at a fractional width such as 767.5 px
  // (browser zoom, classic scrollbars) neither applies. Range syntax splits at one point.
  it('use range syntax, so every width falls on exactly one side', () => {
    const conditions = STYLESHEETS.flatMap((file) =>
      conditionalBlocks(file).map(({ condition }) => ({ file, condition })),
    );
    const widths = conditions.filter(({ condition }) => condition.includes('width'));
    expect(widths.length).toBeGreaterThanOrEqual(10);
    for (const { file, condition } of widths) {
      expect(condition, file).not.toMatch(/(min|max)-width/);
      expect(condition, file).toMatch(/^plp-page \(width (<|>=) \d+px\)$/);
    }
  });

  it('hide a section on one side of 768 px each, never on both or neither', () => {
    const blocks = conditionalBlocks('./frame.module.css');
    const holding = (selector: string) =>
      blocks.filter(({ rules }) =>
        new RegExp(`\\${selector}\\s*\\{[^}]*display:\\s*none`).test(rules),
      );
    expect(holding('.hideDesktop').map(({ condition }) => condition)).toEqual([
      'plp-page (width >= 768px)',
    ]);
    expect(holding('.hideMobile').map(({ condition }) => condition)).toEqual([
      'plp-page (width < 768px)',
    ]);
  });
});

describe('motion presets', () => {
  it('hide a part only while the runtime holds its section, so pages without JavaScript show all', () => {
    // Keyframes start from 0 opacity; they only run once a section is `run`.
    const keyframe = /^(from|to|\d+%)$/;
    const hiding = everyRule.filter(
      ([selector, body]) => !keyframe.test(selector) && /(?<![\w-])opacity:\s*0\s*;/.test(body),
    );
    expect(hiding.length).toBeGreaterThanOrEqual(1);
    for (const [selector] of hiding) {
      expect(selector).toContain("[data-motion='wait']");
    }
  });

  it('move parts with transform and opacity only', () => {
    const css = readFileSync(new URL('./motion/motion.module.css', import.meta.url), 'utf8');
    for (const [, frames = ''] of css.matchAll(
      /@keyframes[^{]+\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g,
    )) {
      for (const [, property = ''] of frames.matchAll(/([\w-]+)\s*:/g)) {
        expect(['opacity', 'transform']).toContain(property);
      }
    }
  });

  it('draw the line between the steps of a process, and leave it drawn without motion', () => {
    const benefits = readFileSync(
      new URL('./sections/Benefits.module.css', import.meta.url),
      'utf8',
    );
    expect(benefits).toMatch(
      /\[data-motion='run'\]\[data-motion-accents~='steps'\] \.step:not\(:last-child\)::after \{[^}]*animation-name: draw;/,
    );
    const still = conditionalBlocks('./sections/Benefits.module.css').filter(({ condition }) =>
      ['(prefers-reduced-motion: reduce)', 'print'].includes(condition),
    );
    expect(still).toHaveLength(2);
    for (const { rules } of still) {
      expect(rules).toMatch(/transform:\s*none !important;/);
    }
  });

  it('show every part on a device that asks for less motion, and in print', () => {
    const blocks = conditionalBlocks('./motion/motion.module.css').filter(({ condition }) =>
      ['(prefers-reduced-motion: reduce)', 'print'].includes(condition),
    );
    expect(blocks).toHaveLength(2);
    for (const { rules } of blocks) {
      expect(rules).toMatch(/animation:\s*none !important;/);
      expect(rules).toMatch(/opacity:\s*1 !important;/);
    }
  });
});

describe('sticky contact bar (ADR-038)', () => {
  it('sticks to the bottom of a phone screen only', () => {
    const selector = ".section[data-section-type='quick_contact'][data-variant='sticky_bar']";
    const blocks = conditionalBlocks('./frame.module.css').filter(({ rules }) =>
      rules.includes(selector),
    );
    expect(blocks.map(({ condition }) => condition)).toEqual(['plp-page (width < 768px)']);
    expect(blocks[0]?.rules).toMatch(/position:\s*sticky;/);
    expect(blocks[0]?.rules).toMatch(/bottom:\s*0;/);
  });
});
