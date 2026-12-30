import type { CSSProperties } from 'react';
import { plainNumber, withUnit } from '@/lib/numbers';
import type { Loadable } from '../api/loadable';
import { expectedText } from '../estimation/effort';
import { effortIn, sumIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import type { Standouts, StandoutWorkItem } from '../summary/projectSummary';
import { EntryName, StandoutTable } from './StandoutTable';
import styles from './WidestEstimates.module.scss';

export interface WidestEstimatesProps {
  projectId: string;
  unit: EffortUnit;
  standouts: Loadable<Standouts<StandoutWorkItem>>;
}

/** The work items whose estimate could move the total most, widest first (015 FR-013, 016 FR-019) */
export function WidestEstimates({ projectId, unit, standouts }: WidestEstimatesProps) {
  // From all entries, also those not shown yet, so that no bar jumps when they are
  const maxima = standouts.state === 'loaded' ? standouts.entries.map(({ max }) => max) : [];
  const scale = Math.max(...maxima);
  // As many characters as the longest number beside a bar
  const room = Math.max(...maxima.map((max) => sumIn(unit, max).length));

  return (
    <StandoutTable
      label="Widest estimates"
      plural="work items"
      intro="Split these work items, or ask the client about them."
      standouts={standouts}
      rowClassName={styles.Row}
      columns={[
        {
          name: 'Work item',
          className: styles.Item,
          kind: 'header',
          isText: true,
          render: ({ id, name, place }) => (
            <>
              <EntryName projectId={projectId} to="workItems" hash={id && `item-${id}`} className={styles.Name}>
                {name}
              </EntryName>{' '}
              <span className={styles.Place}>{place}</span>
            </>
          ),
        },
        {
          name: `Min to max ${unitNames[unit]}`,
          className: styles.Range,
          isText: true,
          render: ({ min, max, expected }) => (
            <span
              className={styles.Bar}
              style={
                {
                  '--room': `${plainNumber(room)}ch`,
                  '--min': `${plainNumber((min / scale) * 100)}%`,
                  '--max': `${plainNumber((max / scale) * 100)}%`,
                  '--expected': `${plainNumber((expected / scale) * 100)}%`,
                } as CSSProperties // React does not type custom properties
              }
            >
              <span className={styles.Min}>{sumIn(unit, min)}</span>
              <span className={styles.To}> to </span>
              <span className={styles.Max}>{sumIn(unit, max)}</span>
            </span>
          ),
        },
        { name: `Expected ${unitNames[unit]}`, className: styles.Expected, render: ({ expected }) => effortIn(unit, expected) },
        { name: `Gap ${unitNames[unit]}`, className: styles.Gap, kind: 'strong', render: ({ gap }) => sumIn(unit, gap) },
        { name: 'Of the project', className: styles.Share, kind: 'quiet', render: ({ shareOfProject }) => withUnit(expectedText(shareOfProject), '%') },
      ]}
    />
  );
}
