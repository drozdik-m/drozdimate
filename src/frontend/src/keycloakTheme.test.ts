import { describe, expect, it } from 'vitest';
import themeSource from '../../Drozdimate.AppHost/keycloak/themes/drozdimate/login/resources/css/drozdimate.css?raw';
import paletteSource from './styles/tokens/_palette.scss?raw';
import scalesSource from './styles/tokens/_scales.scss?raw';

/** Reads every `--name: value;` declaration, without comments */
function readCustomProperties(source: string): Map<string, string> {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const properties = new Map<string, string>();
  for (const match of withoutComments.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    properties.set(match[1], match[2].trim());
  }
  return properties;
}

// The theme's scale values and the frontend tokens they mirror
const MIRRORED_SCALES: Record<string, string> = {
  '--dz-border-width': '--border-width',
  '--dz-shadow-offset': '--shadow-offset',
  '--dz-focus-width': '--focus-width',
  '--dz-focus-offset': '--focus-offset',
  '--dz-radius': '--radius-sm',
};

describe('Keycloak sign-in theme', () => {
  const theme = readCustomProperties(themeSource);
  const palette = readCustomProperties(paletteSource);
  const scales = readCustomProperties(scalesSource);
  const themeColors = [...theme].filter(([name, value]) => name.startsWith('--dz-') && value.startsWith('#'));

  it('mirrors palette colors', () => {
    expect(themeColors.length).toBeGreaterThan(0);
  });

  it.each(themeColors)('%s equals the palette token it mirrors', (name, value) => {
    const paletteName = name.replace('--dz-', '--palette-');
    expect(palette.get(paletteName), `${paletteName} is not in _palette.scss`).toBeDefined();
    expect(value.toUpperCase()).toBe(palette.get(paletteName)?.toUpperCase());
  });

  it.each(Object.entries(MIRRORED_SCALES))('%s equals %s', (themeName, tokenName) => {
    expect(theme.get(themeName)).toBe(scales.get(tokenName));
  });

  it('uses the brand typeface', () => {
    expect(theme.get('--dz-font')).toBe(scales.get('--font-family-sans'));
  });

  it('has no pixel lengths', () => {
    expect(themeSource).not.toMatch(/\d+px\b/);
  });
});
