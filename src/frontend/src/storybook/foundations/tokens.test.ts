import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readTokens, resolveToken } from './tokens';

const css = `
  :root {
    --palette-red-600: #C31432;
    --palette-paper-0: #FFFFFF;
    --space-1: 0.25rem;
    --font-size-md: 1rem;
  }
  :root, [data-theme='light'] {
    --color-primary: var(--palette-red-600);
    --color-link: var(--color-primary);
    --color-surface: var(--palette-paper-0);
  }
  .unrelated {
    --palette-ignored: #000000;
  }
  @media (prefers-reduced-motion: reduce) {
    :root {
      --duration-fast: 0ms;
    }
  }
`;

let style: HTMLStyleElement;

beforeEach(() => {
  style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
});

afterEach(() => {
  style.remove();
});

describe('readTokens', () => {
  it('collects only custom properties from :root and the theme selector, in source order', () => {
    const tokens = readTokens();
    expect(tokens['--palette-'].map((token) => token.name)).toEqual(['--palette-red-600', '--palette-paper-0']);
    expect(tokens['--color-'].map((token) => token.name)).toEqual([
      '--color-primary',
      '--color-link',
      '--color-surface',
    ]);
  });

  it('groups tokens by prefix', () => {
    const tokens = readTokens();
    expect(tokens['--space-']).toEqual([{ name: '--space-1', rawValue: '0.25rem', resolvedValue: '0.25rem' }]);
    expect(tokens['--font-'].map((token) => token.name)).toEqual(['--font-size-md']);
    expect(tokens['--logo-']).toEqual([]);
  });

  it('ignores rules nested in @media', () => {
    expect(readTokens()['--duration-']).toEqual([]);
  });

  it('resolves var() chains to the final value', () => {
    const link = readTokens()['--color-'].find((token) => token.name === '--color-link');
    expect(link).toEqual({ name: '--color-link', rawValue: 'var(--color-primary)', resolvedValue: '#C31432' });
  });

  it('skips style sheets whose rules cannot be read', () => {
    const crossOrigin = {
      get cssRules(): CSSRuleList {
        throw new DOMException('Cross-origin', 'SecurityError');
      },
    };
    // A real cross-origin sheet cannot be created in jsdom; this stand-in only implements cssRules
    const sheets = [crossOrigin as unknown as CSSStyleSheet, ...document.styleSheets];
    expect(readTokens(sheets)['--palette-']).toHaveLength(2);
  });
});

describe('resolveToken', () => {
  const map = new Map([
    ['--a', 'var(--b)'],
    ['--b', 'var(--c)'],
    ['--c', '#123456'],
    ['--shadow', 'var(--c) 0 0'],
    ['--loop-a', 'var(--loop-b)'],
    ['--loop-b', 'var(--loop-a)'],
  ]);

  it('follows nested references', () => {
    expect(resolveToken('--a', map)).toBe('#123456');
  });

  it('replaces references inside composite values', () => {
    expect(resolveToken('--shadow', map)).toBe('#123456 0 0');
  });

  it('returns an empty string for an unknown token', () => {
    expect(resolveToken('--missing', map)).toBe('');
  });

  it('stops on a reference cycle', () => {
    expect(() => resolveToken('--loop-a', map)).not.toThrow();
  });
});
