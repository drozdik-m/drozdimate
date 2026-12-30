import type { ReactNode } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import type { SettingsInUse } from '../estimation/effort';
import { effortIn, rangeWithUnit, unitNames, type EffortUnit } from '../summary/effortUnit';
import { WithoutWarrantyNote, WithWarrantyNote } from '../summary/notes';
import type { EstimateSummary, FinalNumber } from '../summary/projectSummary';
import { wordFor } from '../summary/words';
import { InfoNote } from './InfoNote';
import { NothingYet } from './NothingYet';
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
}

/** The two numbers for the client: the expected effort without and with warranty, each with its range (015 FR-010) */
export function FinalNumbers({ projectId, unit, estimate, settings, warranty, hasAreas }: FinalNumbersProps) {
  if (estimate.state === 'loading') {
    return <LoadingState label="Calculating the final numbers…" />;
  }
  if (estimate.state === 'failed') {
    return (
      <InlineError
        message="The work items could not be loaded, so the final numbers are not known."
        onRetry={estimate.onRetry}
        retrying={estimate.retrying}
      />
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
    <div className={styles.Root}>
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
        <Final name={`With warranty of ${warranty} %`} unit={unit} number={withWarranty} confidence={confidence}>
          <WithWarrantyNote projectId={projectId} unit={unit} withoutWarranty={withoutWarranty} withWarranty={withWarranty} warranty={warranty} />
        </Final>
      </dl>
      <p className={styles.Risks}>Risks are not included.</p>
      {missingCount > 0 && (
        <Remark>
          {missingCount} of {leafCount} work {wordFor(leafCount, 'item', 'items')} {wordFor(missingCount, 'is', 'are')} not estimated, so the numbers are too low.
        </Remark>
      )}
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
        <InfoNote label={`About the number ${name.charAt(0).toLowerCase()}${name.slice(1)}`}>{children}</InfoNote>
      </dt>
      <dd className={styles.Number}>
        {effortIn(unit, number.expected)} <span className={styles.Unit}>{unitNames[unit]}</span>
      </dd>
      <dd className={styles.Range}>
        {rangeWithUnit(unit, number.expected, number)} at {confidence} %
      </dd>
    </div>
  );
}
