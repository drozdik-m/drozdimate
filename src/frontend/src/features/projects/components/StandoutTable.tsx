import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import type { Loadable } from '../api/loadable';
import { SectionLink } from './SectionLink';
import styles from './StandoutTable.module.scss';

/** How many entries show before "Show all" */
const shownFirst = 5;

interface StandoutColumn<T> {
  /** With its unit. A block shows it beside the value, unless the column has no label */
  name: string;
  /** Its place in the grid, from the module of the table */
  className: string;
  /** `strong` for the number that the entries are sorted by, `quiet` for one that matters less */
  kind?: 'header' | 'strong' | 'quiet';
  /** Text stands on the left, numbers on the right */
  isText?: boolean;
  /** For a value that explains itself in a block */
  hasNoLabel?: boolean;
  render: (entry: T) => ReactNode;
}

interface StandoutTableProps<T> {
  /** Names the table for screen readers */
  label: string;
  /** Such as "work items", for the texts while they are not there */
  plural: string;
  /** What to do about the entries, and how to read them */
  intro?: ReactNode;
  standouts: Loadable<{ entries: readonly T[] }>;
  /** The areas and columns of the grid */
  rowClassName: string;
  columns: readonly StandoutColumn<T>[];
}

/**
 * What the two lists of entries that stand out have in common: their states, the first five and then all, and the roles of a table.
 * It is laid out by a grid, like the table by area: a narrow one shows each entry as a block with labels (016 R-09).
 */
export function StandoutTable<T extends { key: string }>({ label, plural, intro, standouts, rowClassName, columns }: StandoutTableProps<T>) {
  const [isShowingAll, setShowingAll] = useState(false);

  if (standouts.state === 'loading') {
    return <LoadingState label={`Checking the ${plural}…`} />;
  }
  if (standouts.state === 'failed') {
    return <InlineError message={`The ${plural} could not be checked.`} onRetry={standouts.onRetry} retrying={standouts.retrying} />;
  }

  const { entries } = standouts;
  if (entries.length === 0) {
    return <p>Nothing stands out.</p>;
  }

  return (
    <div className={styles.Root}>
      {intro && <p>{intro}</p>}
      <div role="table" aria-label={label} className={styles.Table}>
        <div role="rowgroup">
          <div role="row" className={cx(styles.Row, styles.Headings, rowClassName)}>
            {columns.map(({ name, className, kind, isText }) => (
              <div key={name} role="columnheader" className={cx(className, !isText && styles.Number, kind === 'strong' && styles.strong)}>
                {name}
              </div>
            ))}
          </div>
        </div>
        <div role="rowgroup">
          {(isShowingAll ? entries : entries.slice(0, shownFirst)).map((entry) => (
            <div key={entry.key} role="row" className={cx(styles.Row, rowClassName)}>
              {columns.map(({ name, className, kind, isText, hasNoLabel, render }) => (
                <div
                  key={name}
                  role={kind === 'header' ? 'rowheader' : 'cell'}
                  className={cx(styles.Cell, className, !isText && styles.Number, kind && styles[kind])}
                >
                  {!hasNoLabel && kind !== 'header' && <span className={styles.Label}>{name} </span>}
                  {render(entry)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {entries.length > shownFirst && (
        // One button for both, so it keeps the focus
        <Button variant="secondary" size="sm" className={styles.Toggle} aria-expanded={isShowingAll} onClick={() => setShowingAll(!isShowingAll)}>
          {isShowingAll ? `Show the first ${formatNumber(shownFirst)}` : `Show all ${formatNumber(entries.length)}`}
        </Button>
      )}
    </div>
  );
}

interface EntryNameProps {
  projectId: string;
  to: 'workItems' | 'risks';
  /** `undefined` while the entry is not stored in its section yet. Then only its name shows */
  hash: string | undefined;
  className?: string;
  children: string;
}

/** Leads to the entry in its section */
export function EntryName({ projectId, to, hash, className, children }: EntryNameProps) {
  return hash ? (
    <SectionLink projectId={projectId} to={to} hash={hash} className={className}>
      {children}
    </SectionLink>
  ) : (
    <span className={className}>{children}</span>
  );
}
