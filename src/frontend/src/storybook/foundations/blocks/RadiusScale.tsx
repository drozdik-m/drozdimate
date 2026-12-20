import { useTokens } from '../useTokens';
import styles from './RadiusScale.module.scss';

/** One bordered square per --radius-* token */
export function RadiusScale() {
  const radii = useTokens()['--radius-'];

  return (
    <ul className={styles.Rows}>
      {radii.map((token) => (
        <li key={token.name} className={styles.Item}>
          <div className={styles.Square} style={{ borderRadius: `var(${token.name})` }} />
          <code>
            {token.name}: {token.resolvedValue}
          </code>
        </li>
      ))}
    </ul>
  );
}
