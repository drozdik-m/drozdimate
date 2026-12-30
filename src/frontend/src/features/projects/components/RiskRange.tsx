import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import { effortIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import { RiskRangeNote } from '../summary/notes';
import type { RiskCase, RiskRangeSummary } from '../summary/projectSummary';
import { wordFor } from '../summary/words';
import { InfoNote } from './InfoNote';
import { NothingYet } from './NothingYet';
import styles from './RiskRange.module.scss';

export interface RiskRangeProps {
  projectId: string;
  unit: EffortUnit;
  range: Loadable<RiskRangeSummary>;
}

const caseNames: Readonly<Record<RiskCase['kind'], string>> = {
  noneHappens: 'No risk happens',
  onAverage: 'On average',
  allHappen: 'Every risk happens',
};

/** What the effort could be if risks happen. It stands apart from the final numbers, because it is not added to them (015 FR-011) */
export function RiskRange({ projectId, unit, range }: RiskRangeProps) {
  return (
    <div className={styles.Root}>
      <div className={styles.Title}>
        <h4>If risks happen</h4>
        <InfoNote label="About the possible risk range">
          <RiskRangeNote projectId={projectId} unit={unit} range={range.state === 'loaded' ? range : undefined} />
        </InfoNote>
      </div>
      <Cases projectId={projectId} unit={unit} range={range} />
    </div>
  );
}

function Cases({ projectId, unit, range }: RiskRangeProps) {
  if (range.state === 'loading') {
    return <LoadingState label="Calculating the risk range…" />;
  }
  if (range.state === 'failed') {
    return <InlineError message="The risk range could not be calculated." onRetry={range.onRetry} retrying={range.retrying} />;
  }

  const { cases, riskCount, notRatedCount } = range;
  if (cases.length === 0) {
    return (
      <NothingYet projectId={projectId} to="risks" link="Go to Risks">
        No risk counts yet. Rate your risks to see the range.
      </NothingYet>
    );
  }

  const columns = ['Extra effort', 'Project without warranty', 'Project with warranty'];
  return (
    <>
      <table className={styles.Table}>
        <thead>
          <tr>
            <td />
            {columns.map((column) => (
              <th key={column} scope="col">
                {column} <span className={styles.Unit}>{unitNames[unit]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cases.map(({ kind, extraEffort, withoutWarranty, withWarranty }) => (
            <tr key={kind}>
              <th scope="row">{caseNames[kind]}</th>
              <td>{effortIn(unit, extraEffort)}</td>
              <td>{effortIn(unit, withoutWarranty)}</td>
              <td>{effortIn(unit, withWarranty)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {notRatedCount > 0 && (
        <p className={styles.Details}>
          {notRatedCount} of {riskCount} {wordFor(riskCount, 'risk', 'risks')}{' '}
          {wordFor(notRatedCount, 'does not count, because it is', 'do not count, because they are')} not rated.
        </p>
      )}
    </>
  );
}
