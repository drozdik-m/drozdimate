import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { Prose } from '@/components/ui/Prose';
import { cx } from '@/lib/cx';
import { formatNumber, formatPercent, plainNumber } from '@/lib/numbers';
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

interface Column {
  key: Exclude<TableNoteTopic, 'share' | 'warranty'>;
  name: string;
  textOf: (unit: EffortUnit, numbers: EffortNumbers) => string;
}

const expected: Column = { key: 'expected', name: 'Expected', textOf: (unit, numbers) => effortIn(unit, numbers.expected) };
/** What the expected effort is calculated from. These columns stand behind the share */
const entered: readonly Column[] = [
  { key: 'min', name: 'Min', textOf: (unit, { min }) => sumIn(unit, min) },
  { key: 'mostLikely', name: 'Most likely', textOf: (unit, { mostLikely }) => sumIn(unit, mostLikely) },
  { key: 'max', name: 'Max', textOf: (unit, { max }) => sumIn(unit, max) },
];
const average: Column = { key: 'average', name: 'Average', textOf: (unit, numbers) => effortIn(unit, numbers.average) };

const statuses: Readonly<Record<ShareStatus, { tone: 'low' | 'medium' | 'high'; text: string }>> = {
  onTarget: { tone: 'low', text: 'On target' },
  bitOff: { tone: 'medium', text: 'A bit off' },
  farOff: { tone: 'high', text: 'Far off' },
};

/**
 * Where the effort goes: the expected effort of each area, its share against its target, and the numbers behind it (016 FR-015 to FR-018).
 * It has the roles of a table, but is laid out by a grid: a narrow one shows each row as a block with labels, and keeps its meaning (015 R-09).
 */
export function AreaEffortTable({ projectId, unit, table, warranty }: AreaEffortTableProps) {
  const [showsAverage, setShowsAverage] = useState(false);

  if (table.state === 'loading') {
    return <LoadingState label="Adding up the areas…" />;
  }
  if (table.state === 'failed') {
    return <InlineError message="The areas and their work items could not be loaded." onRetry={table.onRetry} retrying={table.retrying} />;
  }

  const { areas, shareTotal, totals } = table;
  if (areas.length === 0) {
    return (
      <NothingYet projectId={projectId} to="areas" link="Go to Areas">
        No areas yet.
      </NothingYet>
    );
  }

  const withoutEffort = areas.filter(({ numbers }) => numbers === null);
  if (!totals) {
    return <AreasWithoutEffort projectId={projectId} areas={withoutEffort} />;
  }

  // One scale for all bars, so they can be compared
  const scale = Math.max(...areas.flatMap(({ actualShare, target }) => (actualShare === null ? [] : [actualShare, target])));
  const last = showsAverage ? [...entered, average] : entered;
  const noteTopics: readonly { of: TableNoteTopic; name: string }[] = [
    { of: expected.key, name: expected.name },
    { of: 'share', name: 'Share' },
    ...last.map(({ key, name }) => ({ of: key, name })),
  ];

  return (
    <div className={styles.Root}>
      {shareTotal !== 100 && (
        <Remark>
          The areas are not compared with their targets, because the targets total {formatPercent(shareTotal)}.{' '}
          <SectionLink projectId={projectId} to="areas">
            Change them in Areas
          </SectionLink>
        </Remark>
      )}
      <div className={styles.AllNotes}>
        <span>Effort in {unitNames[unit]}</span>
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

      <div role="table" aria-label="Estimation by area" className={cx(styles.Table, showsAverage && styles.WithAverage)}>
        <div role="rowgroup">
          <div role="row" className={cx(styles.Row, styles.Headings)}>
            <div role="columnheader" className={styles.Area}>
              Area
            </div>
            <NumberHeading column={expected} unit={unit} projectId={projectId} warranty={warranty} />
            <div role="columnheader" aria-label="Share / target" className={styles.Share}>
              <span className={styles.HeadingText}>
                Share / target
                <InfoNote label="About Share">
                  <TableNote of="share" projectId={projectId} warranty={warranty} />
                </InfoNote>
              </span>
            </div>
            {last.map((column) => (
              <NumberHeading key={column.key} column={column} unit={unit} projectId={projectId} warranty={warranty} />
            ))}
          </div>
        </div>

        <div role="rowgroup">
          {areas.map(
            (area) => area.numbers && <AreaRow key={area.id} projectId={projectId} unit={unit} area={area} numbers={area.numbers} scale={scale} last={last} />,
          )}
        </div>

        <div role="rowgroup" className={styles.Totals}>
          <Row kind="total" name="Total without warranty" numbers={totals.withoutWarranty} unit={unit} last={last}>
            {totals.withoutWarranty.expected > 0 && <ShareText share={formatNumber(100)} target={shareTotal} />}
          </Row>
          <Row
            kind="light"
            name={
              <>
                Warranty {formatPercent(warranty)}
                <InfoNote label="About the warranty">
                  <TableNote of="warranty" projectId={projectId} warranty={warranty} />
                </InfoNote>
              </>
            }
            numbers={totals.warranty}
            unit={unit}
            last={last}
          />
          <Row kind="total" name="Total with warranty" numbers={totals.withWarranty} unit={unit} last={last} />
        </div>
      </div>

      <div className={styles.Below}>
        {withoutEffort.length > 0 && <AreasWithoutEffort projectId={projectId} areas={withoutEffort} />}
        <Button size="sm" variant="secondary" aria-expanded={showsAverage} className={styles.AverageButton} onClick={() => setShowsAverage(!showsAverage)}>
          {showsAverage ? 'Hide average' : 'Show average'}
        </Button>
      </div>
    </div>
  );
}

interface NumberHeadingProps extends Pick<AreaEffortTableProps, 'projectId' | 'unit' | 'warranty'> {
  column: Column;
}

function NumberHeading({ column: { key, name }, projectId, unit, warranty }: NumberHeadingProps) {
  return (
    <div role="columnheader" aria-label={`${name} ${unitNames[unit]}`} className={cx(styles.Number, styles[key])}>
      <span>{name}</span>{' '}
      <span className={styles.HeadingText}>
        {unitNames[unit]}
        <InfoNote label={`About ${name}`}>
          <TableNote of={key} projectId={projectId} warranty={warranty} />
        </InfoNote>
      </span>
    </div>
  );
}

/** One line for what has nothing to show in the table (FR-017) */
function AreasWithoutEffort({ projectId, areas }: { projectId: string; areas: readonly AreaSummary[] }) {
  return (
    <p className={styles.WithoutEffort}>
      <strong>
        {formatNumber(areas.length)} {wordFor(areas.length, 'area', 'areas')} without effort:
      </strong>{' '}
      {areas.map(({ id, name, target }, index) => (
        <Fragment key={id}>
          {index > 0 && ', '}
          <SectionLink projectId={projectId} to="workItems" hash={`area-${id}`}>
            {name}
          </SectionLink>{' '}
          (target {formatPercent(target)})
        </Fragment>
      ))}
    </p>
  );
}

interface AreaRowProps extends Pick<RowProps, 'unit' | 'last'> {
  projectId: string;
  area: AreaSummary;
  numbers: EffortNumbers;
  /** The share at the end of the longest possible bar, in percent */
  scale: number;
}

function AreaRow({ projectId, unit, area: { id, name, target, leafCount, missingCount, actualShare, status }, numbers, scale, last }: AreaRowProps) {
  const isOff = status !== null && status !== 'onTarget';
  return (
    <Row
      name={
        <>
          <SectionLink projectId={projectId} to="workItems" hash={`area-${id}`} className={styles.AreaLink}>
            {name}
          </SectionLink>
          {missingCount > 0 && (
            <span className={styles.Missing}>
              {formatNumber(missingCount)} of {formatNumber(leafCount)} not estimated
            </span>
          )}
        </>
      }
      numbers={numbers}
      unit={unit}
      last={last}
    >
      {actualShare !== null && (
        <span
          className={cx(styles.Bar, isOff && styles[statuses[status].tone])}
          style={{ '--share': `${plainNumber((actualShare / scale) * 100)}%`, '--target': `${plainNumber((target / scale) * 100)}%` } as CSSProperties}
          aria-hidden="true"
        />
      )}
      <ShareText share={actualShare === null ? null : expectedText(actualShare)} target={target} />
      {status === 'onTarget' && <span className={styles.SrOnly}>, {statuses.onTarget.text}</span>}
      {isOff && (
        <span className={styles.Status}>
          <Badge tone={statuses[status].tone}>{statuses[status].text}</Badge>
        </span>
      )}
    </Row>
  );
}

/** Such as "20.4 / 8 %" */
function ShareText({ share, target }: { share: string | null; target: number }) {
  return (
    <span className={styles.ShareText}>
      <span className={styles.Label}>Share / target</span>{' '}
      {share === null ? (
        <span className={styles.Target}>target {formatPercent(target)}</span>
      ) : (
        <span>
          <strong>{share}</strong> <span className={styles.Target}>/ {formatPercent(target)}</span>
        </span>
      )}
    </span>
  );
}

interface RowProps {
  name: ReactNode;
  unit: EffortUnit;
  numbers: EffortNumbers;
  /** The columns behind the share */
  last: readonly Column[];
  /** A total stands out as a whole row; a light row matters less than its neighbors */
  kind?: 'total' | 'light';
  /** What stands in the column "Share / target" */
  children?: ReactNode;
}

function Row({ name, unit, numbers, last, kind, children }: RowProps) {
  const numberIn = ({ key, name: label, textOf }: Column) => (
    <div key={key} role="cell" className={cx(styles.Number, styles[key])}>
      <span className={styles.Label}>{label}</span> <span>{textOf(unit, numbers)}</span>
    </div>
  );

  return (
    <div role="row" className={cx(styles.Row, kind && styles[kind])}>
      <div role="rowheader" className={styles.Area}>
        {name}
      </div>
      {numberIn(expected)}
      <div role="cell" className={styles.Share}>
        {children}
      </div>
      {last.map(numberIn)}
    </div>
  );
}
