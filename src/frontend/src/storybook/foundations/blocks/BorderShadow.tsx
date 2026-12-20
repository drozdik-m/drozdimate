import { cx } from '@/lib/cx';
import { useTokens } from '../useTokens';
import styles from './BorderShadow.module.scss';

/** Border, shadow and focus tokens, and the four states of a brutal surface */
export function BorderShadow() {
  const tokens = useTokens();
  const values = [...tokens['--border-'], ...tokens['--shadow-'], ...tokens['--focus-']];

  return (
    <div className={styles.Root}>
      <ul className={styles.Values}>
        {values.map((token) => (
          <li key={token.name}>
            <code>
              {token.name}: {token.resolvedValue}
            </code>
          </li>
        ))}
      </ul>

      <ul className={styles.Tiles}>
        <li>
          <button type="button" className={cx(styles.Tile, styles.live)}>
            Rest
            <span className={styles.Caption}>Live: hover, press or Tab to it</span>
          </button>
        </li>
        <li>
          <div className={cx(styles.Tile, styles.hover)}>
            Hover
            <span className={styles.Caption}>Static: pressed halfway, shadow halved</span>
          </div>
        </li>
        <li>
          <div className={cx(styles.Tile, styles.pressed)}>
            Pressed
            <span className={styles.Caption}>Static: moved into its shadow</span>
          </div>
        </li>
        <li>
          <div className={cx(styles.Tile, styles.focus)}>
            Focus
            <span className={styles.Caption}>Static: ink ring with a gap</span>
          </div>
        </li>
      </ul>
    </div>
  );
}
