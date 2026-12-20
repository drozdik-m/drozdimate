import type { CSSProperties } from 'react';
import type { TokenEntry } from '../tokens';
import { useTokens } from '../useTokens';
import styles from './MotionScale.module.scss';

function MotionRow({ token, motion }: { token: TokenEntry; motion: CSSProperties }) {
  return (
    <li className={styles.Row}>
      <code>
        {token.name}: {token.resolvedValue}
      </code>
      <button type="button" className={styles.Demo} aria-label={`Play ${token.name}: hover or focus`}>
        <span className={styles.Dot} style={motion} />
      </button>
    </li>
  );
}

/** Durations and easings; each demo moves on hover or focus */
export function MotionScale() {
  const tokens = useTokens();

  return (
    <div className={styles.Root}>
      <p className={styles.Note}>
        Under <code>prefers-reduced-motion: reduce</code> every <code>--duration-*</code> resolves to <code>0ms</code>, so
        these demos jump instead of moving.
      </p>
      <ul className={styles.Rows}>
        {tokens['--duration-'].map((token) => (
          <MotionRow
            key={token.name}
            token={token}
            motion={{ transitionDuration: `var(${token.name})` }}
          />
        ))}
        {tokens['--easing-'].map((token) => (
          <MotionRow
            key={token.name}
            token={token}
            motion={{ transitionTimingFunction: `var(${token.name})` }}
          />
        ))}
      </ul>
    </div>
  );
}
