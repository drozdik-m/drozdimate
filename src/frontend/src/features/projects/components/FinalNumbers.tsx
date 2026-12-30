import type { ReactNode } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { cx } from '@/lib/cx';
import { formatNumber, formatPercent } from '@/lib/numbers';
import type { Loadable } from '../api/loadable';
import type { SettingsInUse } from '../estimation/effort';
import { effortIn, rangeWithUnit, unitNames, type EffortUnit } from '../summary/effortUnit';
import { WithoutWarrantyNote, WithWarrantyNote } from '../summary/notes';
import type { EstimateSummary, FinalNumber } from '../summary/projectSummary';
import { wordFor } from '../summary/words';
import { InfoNote } from './InfoNote';
import { NothingYet } from './NothingYet';
import { PartLink } from './PartLink';
import { Remark } from './Remark';
import styles from './FinalNumbers.module.scss';

export interface FinalNumbersProps {
  projectId: string;
  unit: EffortUnit;
  estimate: Loadable<EstimateSummary>;
  settings: SettingsInUse;
  /** In whole percent */
  warranty: number;
  /** Decides where the next step leads while there are no work items. Left out while it is not known */
  hasAreas?: boolean;
  /** What stands beside the numbers on a wide screen, else below them. Left out while there is nothing to add up */
  aside?: ReactNode;
}

/** The two numbers for the client: the expected effort without and with warranty, each with its range (015 FR-010, 016 FR-013) */
export function FinalNumbers({ projectId, unit, estimate, settings, warranty, hasAreas, aside }: FinalNumbersProps) {
  if (estimate.state === 'loading') {
    return (
      <Layout aside={aside}>
        <LoadingState label="Calculating the final numbers…" />
      </Layout>
    );
  }
  if (estimate.state === 'failed') {
    return (
      <Layout aside={aside}>
        <InlineError
          message="The work items could not be loaded, so the final numbers are not known."
          onRetry={estimate.onRetry}
          retrying={estimate.retrying}
        />
      </Layout>
    );
  }

  const { final, leafCount, missingCount } = estimate;
  if (!final) {
    if (leafCount > 0) {
      return (
        <NothingYet projectId={projectId} to="workItems" link="Go to Work items">
          Nothing is estimated yet. Estimate the work items to see the final numbers.
        </NothingYet>
      );
    }
    return hasAreas === false ? (
      <NothingYet projectId={projectId} to="areas" link="Go to Areas">
        Nothing to add up yet. Set up the areas of the project first.
      </NothingYet>
    ) : (
      <NothingYet projectId={projectId} to="workItems" link="Go to Work items">
        Nothing to add up yet. Add work items and estimate them.
      </NothingYet>
    );
  }

  const { withoutWarranty, withWarranty } = final;
  const confidence = settings.rangeConfidence;
  return (
    <Layout
      aside={aside}
      below={
        <>
          {missingCount > 0 && (
            <Remark>
              {formatNumber(missingCount)} of {formatNumber(leafCount)} work {wordFor(leafCount, 'item', 'items')} {wordFor(missingCount, 'is', 'are')} not estimated, see{' '}
              <PartLink projectId={projectId} part="to-do">
                to-do
              </PartLink>
            </Remark>
          )}
          <p>Risks are not included.</p>
        </>
      }
    >
      <dl className={styles.Numbers}>
        <Final name="Without warranty" unit={unit} number={withoutWarranty} confidence={confidence}>
          <WithoutWarrantyNote
            projectId={projectId}
            unit={unit}
            final={withoutWarranty}
            leafCount={leafCount}
            missingCount={missingCount}
            settings={settings}
          />
        </Final>
        <Final name={`With warranty of ${formatPercent(warranty)}`} unit={unit} number={withWarranty} confidence={confidence}>
          <WithWarrantyNote projectId={projectId} unit={unit} withoutWarranty={withoutWarranty} withWarranty={withWarranty} warranty={warranty} />
        </Final>
      </dl>
    </Layout>
  );
}

function Layout({ aside, below, children }: { aside: ReactNode; below?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.Root}>
      <div className={cx(styles.Columns, Boolean(aside) && styles.WithAside)}>
        {children}
        {aside}
      </div>
      {below && <div className={styles.Below}>{below}</div>}
    </div>
  );
}

interface FinalProps {
  name: string;
  unit: EffortUnit;
  number: FinalNumber;
  confidence: number;
  /** The note */
  children: ReactNode;
}

function Final({ name, unit, number, confidence, children }: FinalProps) {
  return (
    <div className={styles.Final}>
      <dt className={styles.Name}>
        {name}
        {/* A name has normal spaces, so it can be searched for */}
        <InfoNote label={`About the number ${name.charAt(0).toLowerCase()}${name.slice(1).replace(/\u00a0/g, ' ')}`}>{children}</InfoNote>
      </dt>
      <dd className={styles.Number}>
        {effortIn(unit, number.expected)} <span className={styles.Unit}>{unitNames[unit]}</span>
      </dd>
      <dd className={styles.Range}>
        {rangeWithUnit(unit, number.expected, number)} at {formatPercent(confidence)}
      </dd>
    </div>
  );
}
