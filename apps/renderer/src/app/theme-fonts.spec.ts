// @vitest-environment node
import { readFileSync } from 'node:fs';
import { themePresetIds } from '@plp/contracts';
import { themePresets } from '@plp/sections/schema';
import { describe, expect, it } from 'vitest';

/** The CSS variables a preset's font stacks read, such as `--font-noto-serif`. */
function fontVariablesOfThemes(): Set<string> {
  const variables = new Set<string>();
  for (const id of themePresetIds) {
    const { heading, body } = themePresets[id].fonts;
    for (const stack of [heading, body]) {
      for (const match of stack.matchAll(/var\((--font-[a-z0-9-]+)\)/g)) {
        variables.add(match[1] ?? '');
      }
    }
  }
  return variables;
}

describe('fonts of the theme presets', () => {
  it('are each loaded under the variable the presets read (ADR-038)', () => {
    const source = ['./layout.tsx', './theme-fonts.ts']
      .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
      .join('\n');
    for (const variable of fontVariablesOfThemes()) {
      expect(source, variable).toContain(`variable: '${variable}'`);
    }
  });

  it('carry the Vietnamese subset and are never preloaded', () => {
    const source = readFileSync(new URL('./theme-fonts.ts', import.meta.url), 'utf8');
    const calls = source.split(/= [A-Z][A-Za-z_0-9]*\(\{/).slice(1);
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call).toContain("subsets: ['latin', 'vietnamese']");
      expect(call).toContain('preload: false');
    }
  });
});
