import { Badge } from '@/components/ui/Badge';
import { cx } from '@/lib/cx';
import type { EntriesBlock, Entry, EntryFact } from '../export/blocks';
import { plainText } from '../export/plainText';
import styles from './ReportEntries.module.scss';

export type ReportEntriesProps = Pick<EntriesBlock, 'entries'>;

/** Boundaries or risks. Without anything but titles they are a simple list, else each stands on its own */
export function ReportEntries({ entries }: ReportEntriesProps) {
  const hasOnlyTitles = entries.every(({ facts, quote }) => facts.length === 0 && !quote);
  return (
    <ul className={hasOnlyTitles ? styles.Titles : styles.Entries}>
      {entries.map((entry) => (
        <li key={entry.key} className={styles.Entry}>
          {hasOnlyTitles ? entry.title : <Details {...entry} />}
        </li>
      ))}
    </ul>
  );
}

function Details({ title, facts, quote }: Entry) {
  return (
    <>
      <p className={styles.Title}>{title}</p>
      {quote && <p className={styles.Quote}>{quote}</p>}
      {facts.length > 0 && (
        <dl className={styles.Facts}>
          {facts.map((fact) => (
            <Fact key={fact.name} {...fact} />
          ))}
        </dl>
      )}
    </>
  );
}

function Fact({ name, value, tone, quote }: EntryFact) {
  const text = value === undefined ? undefined : plainText(value);
  return (
    <div className={cx(styles.Fact, quote !== undefined && styles.Wide)}>
      <dt>{name}</dt>
      {text !== undefined && <dd>{tone ? <Badge tone={tone}>{text}</Badge> : text}</dd>}
      {quote && <dd className={styles.Quote}>{quote}</dd>}
    </div>
  );
}
