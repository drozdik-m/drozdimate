import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { tokensStartingWith, type TokenEntry } from '../tokens';
import { useTokens } from '../useTokens';
import styles from './TypeScale.module.scss';

const PANGRAM = 'Příliš žluťoučký kůň úpěl ďábelské ódy';
const DIACRITICS = 'ěščřžýáíéůú ĚŠČŘŽÝÁÍÉŮÚ';
const PARAGRAPH =
  'Brutalist interfaces lean on type for hierarchy. Příliš žluťoučký kůň úpěl ďábelské ódy, and the line height keeps long Czech text readable across several lines.';

function TokenRows({ tokens, children }: { tokens: TokenEntry[]; children: (token: TokenEntry) => ReactNode }) {
  return (
    <ul className={styles.Rows}>
      {tokens.map((token) => (
        <li key={token.name} className={styles.Row}>
          <code className={styles.Label}>
            {token.name}: {token.resolvedValue}
          </code>
          {children(token)}
        </li>
      ))}
    </ul>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className={styles.Group} aria-labelledby={id}>
      <h3 id={id} className={styles.GroupTitle}>
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Font sizes, weights, line heights, letter spacing and the mono face, all from live tokens */
export function TypeScale() {
  const tokens = useTokens();

  return (
    <div className={styles.Root}>
      <Group id="type-sizes" title="Font size">
        <TokenRows tokens={tokensStartingWith(tokens, '--font-', '--font-size-')}>
          {(token) => (
            <p className={styles.Sample} style={{ fontSize: `var(${token.name})` }}>
              {PANGRAM} {DIACRITICS}
            </p>
          )}
        </TokenRows>
      </Group>

      <Group id="type-weights" title="Font weight">
        <TokenRows tokens={tokensStartingWith(tokens, '--font-', '--font-weight-')}>
          {(token) => (
            <p className={cx(styles.Sample, styles.large)} style={{ fontWeight: `var(${token.name})` }}>
              {PANGRAM}
            </p>
          )}
        </TokenRows>
      </Group>

      <Group id="type-line-heights" title="Line height">
        <TokenRows tokens={tokens['--line-height-']}>
          {(token) => (
            <p className={cx(styles.Sample, styles.Paragraph)} style={{ lineHeight: `var(${token.name})` }}>
              {PARAGRAPH}
            </p>
          )}
        </TokenRows>
      </Group>

      <Group id="type-letter-spacing" title="Letter spacing">
        <TokenRows tokens={tokens['--letter-spacing-']}>
          {(token) => (
            <p className={cx(styles.Sample, styles.display)} style={{ letterSpacing: `var(${token.name})` }}>
              {PANGRAM}
            </p>
          )}
        </TokenRows>
      </Group>

      <Group id="type-families" title="Font family">
        <TokenRows tokens={tokensStartingWith(tokens, '--font-', '--font-family-')}>
          {(token) => (
            <p className={cx(styles.Sample, styles.medium)} style={{ fontFamily: `var(${token.name})` }}>
              {PANGRAM}
            </p>
          )}
        </TokenRows>
        <ul className={styles.Rows}>
          <li className={styles.Row}>
            <code className={styles.Label}>Space Mono regular</code>
            <p className={styles.Mono}>const greeting = &apos;{PANGRAM}&apos;;</p>
          </li>
          <li className={styles.Row}>
            <code className={styles.Label}>Space Mono bold</code>
            <p className={cx(styles.Mono, styles.bold)}>const greeting = &apos;{PANGRAM}&apos;;</p>
          </li>
          <li className={styles.Row}>
            <code className={styles.Label}>Space Mono italic</code>
            <p className={cx(styles.Mono, styles.italic)}>const greeting = &apos;{PANGRAM}&apos;;</p>
          </li>
        </ul>
      </Group>
    </div>
  );
}
