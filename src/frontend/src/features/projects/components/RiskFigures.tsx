import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatNumber, withUnit } from '@/lib/numbers';
import type { Loadable } from '../api/loadable';
import { expectedText } from '../estimation/effort';
import { riskLevelNames, type RiskLevel } from '../risks/riskScales';
import { noReserveText } from '../risks/riskTexts';
import { effortIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import type { ReserveSummary, RiskOverview } from '../summary/projectSummary';
import { InfoNote } from './InfoNote';
import styles from './RiskFigures.module.scss';

export interface RiskFiguresProps {
  unit: EffortUnit;
  risks: Pick<RiskOverview, 'countByLevel' | 'notRatedCount'>;
  /** It needs the expected effort of the project, so it can be missing while the risks are there */
  reserve: Loadable<ReserveSummary>;
  /** Explains the reserve behind an (i) icon */
  note: ReactNode;
}

const levels: readonly RiskLevel[] = ['high', 'medium', 'low'];

/** The numbers beside the matrix: the risk reserve with its share of the estimate, and the risks by level (016 FR-022) */
export function RiskFigures({ unit, risks: { countByLevel, notRatedCount }, reserve, note }: RiskFiguresProps) {
  return (
    <div className={styles.Root}>
      <div>
        <div className={styles.Name}>
          Risk reserve
          <InfoNote label="About the risk reserve">{note}</InfoNote>
        </div>
        <Reserve unit={unit} reserve={reserve} />
      </div>
      <div className={styles.Counts}>
        {levels.map((level) => (
          <Badge key={level} tone={level}>
            {formatNumber(countByLevel[level])} {riskLevelNames[level]}
          </Badge>
        ))}
        {notRatedCount > 0 && <Badge tone="muted">{formatNumber(notRatedCount)} not rated</Badge>}
      </div>
    </div>
  );
}

function Reserve({ unit, reserve }: Pick<RiskFiguresProps, 'unit' | 'reserve'>) {
  if (reserve.state === 'loading') {
    return <LoadingState label="Calculating the risk reserve…" />;
  }
  if (reserve.state === 'failed') {
    return (
      <InlineError
        message="The work items could not be loaded, so the risk reserve is not known."
        onRetry={reserve.onRetry}
        retrying={reserve.retrying}
      />
    );
  }

  const { effort, share, withoutImpactCount } = reserve;
  if (effort === null) {
    return <p>{noReserveText(withoutImpactCount)}</p>;
  }
  return (
    <>
      <p className={styles.Effort}>
        {effortIn(unit, effort)} <span className={styles.Unit}>{unitNames[unit]}</span>
      </p>
      {share !== null && <p className={styles.Details}>{withUnit(expectedText(share), '%')} of the estimate</p>}
      {withoutImpactCount > 0 && (
        <p className={styles.Details}>{formatNumber(withoutImpactCount)} without an impact in MH, because nothing is estimated</p>
      )}
    </>
  );
}
