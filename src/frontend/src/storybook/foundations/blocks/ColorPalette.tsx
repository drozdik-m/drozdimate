import { useTokens } from '../useTokens';
import type { TokenEntry } from '../tokens';
import styles from './ColorPalette.module.scss';

/** Groups `--palette-<family>-<step>` tokens by family, keeping source order */
function byFamily(tokens: TokenEntry[]): Map<string, TokenEntry[]> {
  const families = new Map<string, TokenEntry[]>();
  for (const token of tokens) {
    const family = token.name.replace(/^--palette-/, '').replace(/-[^-]+$/, '');
    families.set(family, [...(families.get(family) ?? []), token]);
  }
  return families;
}

/** Every palette token as a swatch with its name and resolved hex */
export function ColorPalette() {
  const families = byFamily(useTokens()['--palette-']);

  return (
    <div className={styles.Root}>
      {[...families].map(([family, tokens]) => (
        <section key={family} className={styles.Family} aria-labelledby={`palette-${family}`}>
          <h3 id={`palette-${family}`} className={styles.FamilyName}>
            {family}
          </h3>
          <ul className={styles.Swatches}>
            {tokens.map((token) => (
              <li key={token.name} className={styles.Swatch}>
                <div className={styles.Chip} style={{ backgroundColor: `var(${token.name})` }} />
                <code className={styles.Name}>{token.name}</code>
                <code className={styles.Value}>{token.resolvedValue}</code>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
