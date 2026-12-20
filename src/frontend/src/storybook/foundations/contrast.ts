/**
 * WCAG 2.x contrast math (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio).
 * Pure functions with no DOM access, shared by the theme test and the Colors page.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** `text` is normal body text, `large-text` is 18pt or 14pt bold, `ui` is component boundaries and focus indicators */
export type ContrastKind = 'text' | 'large-text' | 'ui';

export const AA_THRESHOLDS: Readonly<Record<ContrastKind, number>> = {
  text: 4.5,
  'large-text': 3,
  ui: 3,
};

/** Parses `#RGB` or `#RRGGBB`; returns null for anything else */
export function parseHex(input: string): Rgb | null {
  const match = input.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) {
    return null;
  }
  const digits = match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join('') : match[1];
  return {
    r: parseInt(digits.slice(0, 2), 16),
    g: parseInt(digits.slice(2, 4), 16),
    b: parseInt(digits.slice(4, 6), 16),
  };
}

function linearChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
}

/** Ratio between two hex colors, from 1 to 21; the argument order does not matter */
export function contrastRatio(foreground: string, background: string): number {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  if (!fg || !bg) {
    throw new Error(`Cannot compute contrast for "${foreground}" on "${background}"`);
  }
  const [lighter, darker] = [relativeLuminance(fg), relativeLuminance(bg)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

export function meetsAA(ratio: number, kind: ContrastKind): boolean {
  return ratio >= AA_THRESHOLDS[kind];
}
