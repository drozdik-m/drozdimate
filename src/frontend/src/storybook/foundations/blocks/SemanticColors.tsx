import { CircleCheck, CircleX } from 'lucide-react';
import { cx } from '@/lib/cx';
import { AA_THRESHOLDS, contrastRatio, meetsAA, parseHex } from '../contrast';
import { CONTRAST_PAIRS, type ContrastPair } from '../contrastPairs';
import { useTokens } from '../useTokens';
import styles from './SemanticColors.module.scss';

function ratioOf(pair: ContrastPair, values: ReadonlyMap<string, string>): number | null {
  const foreground = values.get(`--color-${pair.foreground}`) ?? '';
  const background = values.get(`--color-${pair.background}`) ?? '';
  return parseHex(foreground) && parseHex(background) ? contrastRatio(foreground, background) : null;
}

function Sample({ pair }: { pair: ContrastPair }) {
  const colors = {
    color: `var(--color-${pair.foreground})`,
    backgroundColor: `var(--color-${pair.background})`,
  };
  if (pair.kind === 'ui') {
    return (
      <span className={styles.Sample} style={colors}>
        <span className={styles.Bar} style={{ backgroundColor: colors.color }} />
      </span>
    );
  }
  return (
    <span className={styles.Sample} style={colors}>
      Aa
    </span>
  );
}

/** Every semantic role with its palette reference, plus the live contrast check of data-model.md "Contrast pairs" */
export function SemanticColors() {
  const roles = useTokens()['--color-'];
  const values = new Map(roles.map((token) => [token.name, token.resolvedValue]));

  return (
    <div className={styles.Root}>
      <ul className={styles.Roles}>
        {roles.map((token) => (
          <li key={token.name} className={styles.Role}>
            <div className={styles.Chip} style={{ backgroundColor: `var(${token.name})` }} />
            <div className={styles.Meta}>
              <code className={styles.Name}>{token.name}</code>
              <code className={styles.Muted}>{token.rawValue}</code>
              <code className={styles.Muted}>{token.resolvedValue}</code>
            </div>
          </li>
        ))}
      </ul>

      {/* Scrolls sideways on narrow screens; focusable so keyboard users can scroll it too */}
      <div className={styles.TableScroll} role="region" aria-labelledby="contrast-caption" tabIndex={0}>
        <table className={styles.Table}>
          <caption id="contrast-caption">Contrast pairs, WCAG 2.2 AA</caption>
          <thead>
            <tr>
              <th scope="col">Sample</th>
              <th scope="col">Foreground</th>
              <th scope="col">Background</th>
              <th scope="col">Ratio</th>
              <th scope="col">Needs</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {CONTRAST_PAIRS.map((pair) => {
              const ratio = ratioOf(pair, values);
              const passes = ratio !== null && meetsAA(ratio, pair.kind);
              const Icon = passes ? CircleCheck : CircleX;
              return (
                <tr key={`${pair.foreground}/${pair.background}`}>
                  <td>
                    <Sample pair={pair} />
                  </td>
                  <td>
                    <code>--color-{pair.foreground}</code>
                  </td>
                  <td>
                    <code>--color-{pair.background}</code>
                  </td>
                  <td>{ratio === null ? 'n/a' : `${ratio.toFixed(2)}:1`}</td>
                  <td>
                    {AA_THRESHOLDS[pair.kind]}:1 {pair.kind === 'text' ? 'text' : 'UI'}
                    {pair.exempt && ' (exempt, disabled)'}
                  </td>
                  <td>
                    <span className={cx(styles.Result, passes ? styles.pass : styles.fail)}>
                      <Icon aria-hidden="true" size="1em" />
                      {passes ? 'Pass' : 'Fail'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
