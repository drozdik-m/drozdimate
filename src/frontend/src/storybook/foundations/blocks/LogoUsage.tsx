import { Logo } from '@/components/ui/Logo';
import type { Size } from '@/components/ui/types';
import { cx } from '@/lib/cx';
import { useTokens } from '../useTokens';
import styles from './LogoUsage.module.scss';

const LOGO_SIZES: readonly Size[] = ['sm', 'md', 'lg'];

/** The bird mark on the three brand surfaces, at every size, with minimum size and clear space */
export function LogoUsage() {
  const sizes = useTokens()['--logo-'];

  return (
    <div className={styles.Root}>
      <section className={styles.Group} aria-labelledby="logo-surfaces">
        <h3 id="logo-surfaces" className={styles.GroupTitle}>
          Surfaces
        </h3>
        <ul className={styles.Row}>
          <li className={cx(styles.Surface, styles.onBg)}>
            <Logo size="lg" title="Drozdimate on the page background" />
            <code>--color-text on --color-bg</code>
          </li>
          <li className={cx(styles.Surface, styles.onPrimary)}>
            <Logo size="lg" title="Drozdimate on primary" />
            <code>--color-on-primary on --color-primary</code>
          </li>
          <li className={cx(styles.Surface, styles.onInk)}>
            <Logo size="lg" title="Drozdimate on ink" />
            <code>--color-text-inverse on --color-text</code>
          </li>
        </ul>
      </section>

      <section className={styles.Group} aria-labelledby="logo-sizes">
        <h3 id="logo-sizes" className={styles.GroupTitle}>
          Sizes
        </h3>
        <ul className={styles.Row}>
          {sizes.map((token) => {
            const size = LOGO_SIZES.find((candidate) => token.name === `--logo-size-${candidate}`);
            if (!size) {
              return null;
            }
            return (
              <li key={token.name} className={styles.Item}>
                <Logo size={size} title={`Drozdimate, ${size}`} />
                <code>
                  {token.name}: {token.resolvedValue}
                </code>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.Group} aria-labelledby="logo-rules">
        <h3 id="logo-rules" className={styles.GroupTitle}>
          Minimum size and clear space
        </h3>
        <ul className={styles.Row}>
          <li className={styles.Item}>
            <Logo size="sm" title="Drozdimate at the minimum size" />
            <span>
              Minimum height: <code>--logo-size-sm</code>
            </span>
          </li>
          <li className={styles.Item}>
            <div className={styles.ClearSpace}>
              <Logo size="lg" title="Drozdimate with clear space" />
            </div>
            <span>Clear space: one quarter of the logo height on every side</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
