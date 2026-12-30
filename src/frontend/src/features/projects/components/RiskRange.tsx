import type { ReactNode } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import { effortIn, extraEffortIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import { RiskRangeNote } from '../summary/notes';
import type { RiskCase, RiskRangeSummary } from '../summary/projectSummary';
import { InfoNote } from './InfoNote';
import { NothingYet } from './NothingYet';
import styles from './RiskRange.module.scss';

export interface RiskRangeProps {
  projectId: string;
  unit: EffortUnit;
  range: Loadable<RiskRangeSummary>;
}

const title = 'If risks happen';

const caseNames: Readonly<Record<RiskCase['kind'], string>> = {
  noneHappens: 'No risk',
  onAverage: 'On average',
  allHappen: 'Every risk',
};

/** What the effort could be if risks happen. It stands apart from the final numbers, because it is not added to them (015 FR-011, 016 FR-012) */
export function RiskRange({ projectId, unit, range }: RiskRangeProps) {
  const name = (
    <span className={styles.Name}>
      {title}
      <InfoNote label={`About ${title}`} className={styles.Info}>
        <RiskRangeNote projectId={projectId} unit={unit} range={range.state === 'loaded' ? range : undefined} />
      </InfoNote>
    </span>
  );

  if (range.state === 'loading') {
    return (
      <Box name={name}>
        <LoadingState label="Calculating the risk range…" />
      </Box>
    );
  }
  if (range.state === 'failed') {
    return (
      <Box name={name}>
        <InlineError message="The risk range could not be calculated." onRetry={range.onRetry} retrying={range.retrying} />
      </Box>
    );
  }
  if (range.cases.length === 0) {
    return (
      <Box name={name}>
        <NothingYet projectId={projectId} to="risks" link="Go to Risks">
          No risk counts yet. Rate your risks to see the range.
        </NothingYet>
      </Box>
    );
  }

  return (
    <div className={styles.Root}>
      <table className={styles.Table} aria-label={title}>
        <thead>
          <tr className={styles.Head}>
            <th scope="col">{name}</th>
            <th scope="col">Extra {unitNames[unit]}</th>
            <th scope="col">Without warranty</th>
            <th scope="col">With warranty</th>
          </tr>
        </thead>
        <tbody>
          {range.cases.map(({ kind, extraEffort, withoutWarranty, withWarranty }) => (
            <tr key={kind}>
              <th scope="row">{caseNames[kind]}</th>
              <td>{extraEffortIn(unit, extraEffort)}</td>
              <td>{effortIn(unit, withoutWarranty)}</td>
              <td>{effortIn(unit, withWarranty)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Keeps the place and the heading of the table while there is none */
function Box({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.Root}>
      <div className={styles.Head}>{name}</div>
      <div className={styles.Message}>{children}</div>
    </div>
  );
}
