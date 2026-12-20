/**
 * Reads design tokens from the style sheets loaded in the page (research R-12).
 * Foundation blocks call this at render time and hold no token values in source (FR-014).
 */

export const TOKEN_PREFIXES = [
  '--palette-',
  '--color-',
  '--space-',
  '--font-',
  '--line-height-',
  '--letter-spacing-',
  '--border-',
  '--shadow-',
  '--radius-',
  '--focus-',
  '--z-',
  '--duration-',
  '--easing-',
  '--control-',
  '--checkbox-',
  '--switch-',
  '--icon-',
  '--logo-',
] as const;

export type TokenPrefix = (typeof TOKEN_PREFIXES)[number];

export interface TokenEntry {
  name: string;
  /** The value as declared, for example `var(--palette-red-600)` */
  rawValue: string;
  /** The value after following every var() reference */
  resolvedValue: string;
}

export type TokenGroups = Record<TokenPrefix, TokenEntry[]>;

const TOKEN_SELECTOR = /^(:root|\[data-theme=(["']?)light\2\])$/;

function isTokenRule(rule: CSSRule): rule is CSSStyleRule {
  return rule instanceof CSSStyleRule && rule.selectorText.split(',').some((part) => TOKEN_SELECTOR.test(part.trim()));
}

function readRules(sheet: CSSStyleSheet): CSSRule[] {
  try {
    return [...sheet.cssRules];
  } catch {
    // Cross-origin sheets throw on cssRules access; they never hold our tokens
    return [];
  }
}

/** Every custom property on the token selectors, in source order; a later declaration wins */
export function collectDeclarations(sheets: Iterable<CSSStyleSheet>): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const sheet of sheets) {
    for (const rule of readRules(sheet)) {
      if (!isTokenRule(rule)) {
        continue;
      }
      for (const property of rule.style) {
        if (property.startsWith('--')) {
          declarations.set(property, rule.style.getPropertyValue(property).trim());
        }
      }
    }
  }
  return declarations;
}

/** Follows var() references, also inside composite values; unknown names and cycles resolve to '' */
export function resolveToken(name: string, map: ReadonlyMap<string, string>, seen: ReadonlySet<string> = new Set()): string {
  const value = map.get(name);
  if (value === undefined || seen.has(name)) {
    return '';
  }
  const visited = new Set(seen).add(name);
  return value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, reference: string) => resolveToken(reference, map, visited));
}

export function readTokens(sheets: Iterable<CSSStyleSheet> = document.styleSheets): TokenGroups {
  const declarations = collectDeclarations(sheets);
  // Object.fromEntries loses the key type; the entries come from TOKEN_PREFIXES, so every key is present
  const groups = Object.fromEntries(TOKEN_PREFIXES.map((prefix) => [prefix, [] as TokenEntry[]])) as TokenGroups;
  // Longest prefix first, so --line-height-* never lands in a shorter group
  const byLength = [...TOKEN_PREFIXES].sort((a, b) => b.length - a.length);
  for (const [name, rawValue] of declarations) {
    const prefix = byLength.find((candidate) => name.startsWith(candidate));
    if (prefix) {
      groups[prefix].push({ name, rawValue, resolvedValue: resolveToken(name, declarations) });
    }
  }
  return groups;
}

/** Tokens of one group whose name starts with a narrower prefix, such as `--font-size-` */
export function tokensStartingWith(groups: TokenGroups, prefix: TokenPrefix, narrower: string): TokenEntry[] {
  return groups[prefix].filter((token) => token.name.startsWith(narrower));
}
