import { describe, expect, it } from 'vitest';
import { contrastRatio, meetsAA } from '@/storybook/foundations/contrast';
import { CONTRAST_PAIRS, MODULE_COLORS } from '@/storybook/foundations/contrastPairs';
import paletteSource from '../_palette.scss?raw';
import lightSource from './_light.scss?raw';

interface Block {
  selector: string;
  declarations: Map<string, string>;
}

/** Reads top-level `selector { --name: value; }` blocks; enough for the flat token files */
function parseBlocks(source: string): Block[] {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const blocks: Block[] = [];
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations = new Map<string, string>();
    for (const decl of match[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      declarations.set(decl[1], decl[2].trim());
    }
    blocks.push({ selector: match[1].trim().replace(/\s+/g, ' '), declarations });
  }
  return blocks;
}

const SEMANTIC_TOKENS = [
  'bg',
  'surface',
  'surface-sunken',
  'guidance-surface',
  'highlight-surface',
  'text',
  'text-muted',
  'text-placeholder',
  'text-outside',
  'text-inverse',
  'border',
  'border-subtle',
  'shadow',
  'focus',
  'focus-bg',
  'primary',
  'primary-hover',
  'primary-active',
  'on-primary',
  'secondary',
  'secondary-hover',
  'on-secondary',
  'ghost-hover',
  'highlight',
  'on-highlight',
  'link',
  'link-hover',
  'control-checked',
  'on-control-checked',
  'control-thumb',
  'danger',
  'danger-surface',
  'danger-surface-hover',
  'on-danger-surface',
  'success',
  'success-surface',
  'success-on-surface',
  'warning',
  'warning-surface',
  'warning-on-surface',
  'info',
  'info-surface',
  'info-on-surface',
  ...Array.from({ length: 8 }, (_, index) => `level-${index + 1}`),
  'risk-low',
  'on-risk-low',
  'risk-medium',
  'on-risk-medium',
  'risk-high',
  'on-risk-high',
  ...MODULE_COLORS.flatMap((value) => [`module-${value}-surface`, `module-${value}-mark`, `module-${value}-text`]),
  'branch-surface',
  'outside-line',
  'disabled-surface',
  'disabled-border',
  'disabled-text',
].map((name) => `--color-${name}`);

const paletteBlocks = parseBlocks(paletteSource);
const lightBlocks = parseBlocks(lightSource);
const palette = new Map(paletteBlocks.flatMap((block) => [...block.declarations]));
const theme = lightBlocks[0]?.declarations ?? new Map<string, string>();

function resolve(token: string): string {
  const value = theme.get(`--color-${token}`);
  const reference = value?.match(/^var\((--palette-[\w-]+)\)$/)?.[1];
  const hex = reference ? palette.get(reference) : undefined;
  if (!hex) {
    throw new Error(`--color-${token} does not resolve to a palette hex (got ${value})`);
  }
  return hex;
}

describe('light theme', () => {
  it('is one block on the theme selector', () => {
    expect(lightBlocks).toHaveLength(1);
    expect(lightBlocks[0].selector).toBe(":root, [data-theme='light']");
  });

  it('sets every semantic color token', () => {
    expect([...theme.keys()].sort()).toEqual([...SEMANTIC_TOKENS].sort());
  });

  it('gives each of the 8 levels of a tree its own color', () => {
    const colors = Array.from({ length: 8 }, (_, index) => resolve(`level-${index + 1}`));

    expect(new Set(colors).size).toBe(8);
  });

  it('declares only --color-* tokens, each through a palette reference', () => {
    for (const [name, value] of theme) {
      expect(name).toMatch(/^--color-/);
      expect(value).toMatch(/^var\(--palette-[\w-]+\)$/);
    }
  });

  it.each(CONTRAST_PAIRS.map((pair) => [`${pair.foreground} on ${pair.background}`, pair] as const))(
    '%s meets WCAG 2.2 AA',
    (_, pair) => {
      const ratio = contrastRatio(resolve(pair.foreground), resolve(pair.background));
      expect(meetsAA(ratio, pair.kind), `ratio ${ratio.toFixed(2)}`).toBe(true);
    },
  );
});
