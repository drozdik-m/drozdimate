import { useTokens } from '../useTokens';
import styles from './SpacingScale.module.scss';

/** One bar per --space-* token, drawn at the token's width */
export function SpacingScale() {
  const spaces = useTokens()['--space-'];

  return (
    <ul className={styles.Rows}>
      {spaces.map((token) => (
        <li key={token.name} className={styles.Row}>
          <code className={styles.Label}>
            {token.name}: {token.resolvedValue}
          </code>
          <div className={styles.Bar} style={{ inlineSize: `var(${token.name})` }} />
        </li>
      ))}
    </ul>
  );
}
