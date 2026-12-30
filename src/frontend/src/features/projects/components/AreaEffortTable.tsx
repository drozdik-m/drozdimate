import type { CSSProperties, ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { Prose } from '@/components/ui/Prose';
import { cx } from '@/lib/cx';
import type { Loadable } from '../api/loadable';
import { expectedText } from '../estimation/effort';
import { effortIn, sumIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import { TableNote, TableText, type TableNoteTopic } from '../summary/notes';
import type { AreaSummary, AreaTable, EffortNumbers, ShareStatus } from '../summary/projectSummary';
import { wordFor } from '../summary/words';
import { InfoNote } from './InfoNote';
import { NothingYet } from './NothingYet';
import { Remark } from './Remark';
import { SectionLink } from './SectionLink';
import styles from './AreaEffortTable.module.scss';

export interface AreaEffortTableProps {
  projectId: string;
  unit: EffortUnit;
  table: Loadable<AreaTable>;
  /** In whole percent */
  warranty: number;
}

const columns = [
  { key: 'min', name: 'Min', textOf: (unit, { min }) => sumIn(unit, min) },
  { key: 'mostLikely', name: 'Most likely', textOf: (unit, { mostLikely }) => sumIn(unit, mostLikely) },
  { key: 'max', name: 'Max', textOf: (unit, { max }) => sumIn(unit, max) },
  { key: 'average', name: 'Average', textOf: (unit, { average }) => effortIn(unit, average) },
  { key: 'expected', name: 'Expected', textOf: (unit, { expected }) => effortIn(unit, expected) },
] as const satisfies readonly { key: TableNoteTopic; name: string; textOf: (unit: EffortUnit, numbers: EffortNumbers) => string }[];

const noteTopics: readonly { of: TableNoteTopic; name: string }[] = [...columns.map(({ key, name }) => ({ of: key, name })), { of: 'share', name: 'Share' }];

const statuses: Readonly<Record<ShareStatus, { tone: 'low' | 'medium' | 'high'; text: string }>> = {
  onTarget: { tone: 'low', text: 'On target' },
  bitOff: { tone: 'medium', text: 'A bit off' },
  farOff: { tone: 'high', text: 'Far off' },
};

/** Such as "12.4 points over"; nothing when the shown numbers are equal */
const differenceText = (difference: number) => difference !== 0 && `${Math.abs(difference).toFixed(1)} points ${difference > 0 ? 'over' : 'under'}`;

/**
 * Where the effort goes: five numbers for each area, its share against its target, and the way to the final numbers (015 FR-006 to FR-009).
 * It has the roles of a table, but is laid out by a grid: a narrow one shows each row as a block with labels, and keeps its meaning (R-09).
 */
export function AreaEffortTable({ projectId, unit, table, warranty }: AreaEffortTableProps) {
  if (table.state === 'loading') {
    return <LoadingState label="Adding up the areas…" />;
  }
  if (table.state === 'failed') {
    return <InlineError message="The areas and their work items could not be loaded." onRetry={table.onRetry} retrying={table.retrying} />;
  }

  const { areas, shareTotal, leafCount, missingCount, totals } = table;
  if (areas.length === 0) {
    return (
      <NothingYet projectId={projectId} to="areas" link="Go to Areas">
        No areas yet.
      </NothingYet>
    );
  }

  // One scale for all bars, so they can be compared
  const scale = Math.max(...areas.flatMap(({ actualShare, target }) => [actualShare ?? 0, target]));

  return (
    <div className={styles.Root}>
      {shareTotal !== 100 && (
        <Remark>
          The areas are not compared with their targets, because the targets total {shareTotal} %.{' '}
          <SectionLink projectId={projectId} to="areas">
            Change them in Areas
          </SectionLink>
        </Remark>
      )}
      <div className={styles.AllNotes}>
        <span>
          Effort in {unitNames[unit]}
        </span>
        <InfoNote label="About the numbers of the table">
          <Prose size="sm">
            {noteTopics.map(({ of, name }) => (
              <div key={of}>
                <h4>{name}</h4>
                <TableText of={of} projectId={projectId} warranty={warranty} />
              </div>
            ))}
          </Prose>
        </InfoNote>
      </div>

      <div role="table" aria-label="Estimation by area" className={styles.Table}>
        <div role="rowgroup">
          <div role="row" className={cx(styles.Row, styles.Headings)}>
            <div role="columnheader" className={styles.Area}>
              Area
            </div>
            {columns.map(({ key, name }) => (
              <div key={key} role="columnheader" aria-label={`${name}, in ${unitNames[unit]}`} className={cx(styles.Number, styles[key])}>
                <span>{name}</span>
                <span className={styles.Unit}>
                  {unitNames[unit]}
                  <InfoNote label={`About ${name}`}>
                    <TableNote of={key} projectId={projectId} warranty={warranty} />
                  </InfoNote>
                </span>
              </div>
            ))}
            <div role="columnheader" aria-label="Share" className={styles.Share}>
              <span className={styles.ShareHeading}>
                Share
                <InfoNote label="About Share">
                  <TableNote of="share" projectId={projectId} warranty={warranty} />
                </InfoNote>
              </span>
            </div>
          </div>
        </div>

        <div role="rowgroup">
          {areas.map((area) => (
            <AreaRow key={area.id} projectId={projectId} unit={unit} area={area} scale={scale} />
          ))}
        </div>

        {totals && (
          <div role="rowgroup" className={styles.Totals}>
            <Row kind="total" name="Total without warranty" numbers={totals.withoutWarranty} unit={unit}>
              {totals.withoutWarranty.expected > 0 && (
                <span className={styles.ShareText}>
                  <span className={styles.Label}>Share</span> <strong>100 %</strong> <span className={styles.Target}>target {shareTotal} %</span>
                </span>
              )}
            </Row>
            <Row
              kind="light"
              name={
                <>
                  Warranty {warranty} %
                  <InfoNote label="About the warranty">
                    <TableNote of="warranty" projectId={projectId} warranty={warranty} />
                  </InfoNote>
                </>
              }
              numbers={totals.warranty}
              unit={unit}
            />
            <Row kind="total" name="Total with warranty" numbers={totals.withWarranty} unit={unit} />
          </div>
        )}
      </div>

      {totals && missingCount > 0 && (
        <Remark>
          {missingCount} of {leafCount} work {wordFor(leafCount, 'item', 'items')} {wordFor(missingCount, 'is', 'are')} not estimated, so the shares can still shift.
        </Remark>
      )}
    </div>
  );
}

interface AreaRowProps {
  projectId: string;
  unit: EffortUnit;
  area: AreaSummary;
  /** The share at the end of the longest possible bar, in percent */
  scale: number;
}

function AreaRow({ projectId, unit, area: { id, name, target, leafCount, missingCount, numbers, actualShare, status, difference }, scale }: AreaRowProps) {
  return (
    <Row
      name={
        <>
          <SectionLink projectId={projectId} to="workItems" hash={`area-${id}`} className={styles.AreaLink}>
            {name}
          </SectionLink>
          {numbers && missingCount > 0 && (
            <span className={styles.Missing}>
              {missingCount} of {leafCount} not estimated
            </span>
          )}
        </>
      }
      numbers={numbers}
      emptyText={leafCount === 0 ? 'No work items' : 'Nothing estimated'}
      unit={unit}
    >
      <span className={styles.ShareText}>
        <span className={styles.Label}>Share</span> {actualShare !== null && <strong>{expectedText(actualShare)} %</strong>}{' '}
        <span className={styles.Target}>target {target} %</span>
      </span>
      {actualShare !== null && (
        <span
          className={cx(styles.Bar, status && styles[statuses[status].tone])}
          style={{ '--share': `${(actualShare / scale) * 100}%`, '--target': `${(target / scale) * 100}%` } as CSSProperties}
          aria-hidden="true"
        />
      )}
      {status && difference !== null && (
        <span className={styles.Status}>
          <Badge tone={statuses[status].tone}>{statuses[status].text}</Badge>
          {difference !== 0 && <span className={styles.SrOnly}>, </span>}
          <span className={styles.Difference}>{differenceText(difference)}</span>
        </span>
      )}
    </Row>
  );
}

interface RowProps {
  name: ReactNode;
  unit: EffortUnit;
  numbers: EffortNumbers | null;
  /** Stands in place of the numbers when there are none */
  emptyText?: string;
  /** A total stands out as a whole row; a light row matters less than its neighbors */
  kind?: 'total' | 'light';
  /** What stands in the column "Share" */
  children?: ReactNode;
}

function Row({ name, unit, numbers, emptyText, kind, children }: RowProps) {
  return (
    <div role="row" className={cx(styles.Row, kind && styles[kind])}>
      <div role="rowheader" className={styles.Area}>
        {name}
      </div>
      {numbers ? (
        columns.map(({ key, name: label, textOf }) => (
          <div key={key} role="cell" className={cx(styles.Number, styles[key])}>
            <span className={styles.Label}>{label}</span> <span>{textOf(unit, numbers)}</span>
          </div>
        ))
      ) : (
        <div role="cell" aria-colspan={columns.length} className={styles.Empty}>
          {emptyText}
        </div>
      )}
      <div role="cell" className={styles.Share}>
        {children}
      </div>
    </div>
  );
}
