import type { ReactNode } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import type { Loadable } from '../api/loadable';
import type { RiskReserve } from '../risks/riskEffort';
import { noReserveAdvice } from '../risks/riskTexts';
import { effortWithUnit } from '../summary/effortUnit';
import { NameLabel } from './NameLabel';
import styles from './RiskReserveSummary.module.scss';

export interface RiskReserveSummaryProps {
  /** It needs the expected effort of the project, so it can be missing while the risks are there */
  reserve: Loadable<RiskReserve>;
  /** The chosen variant, whose reserve this is. Left out for all work */
  variantName?: string;
  /** Explains the reserve behind an (i) icon */
  note: ReactNode;
}

/** The effort to keep aside for risks, in a box of its own, because it is not part of the expected effort beside it (FR-014, FR-016) */
export function RiskReserveSummary({ reserve, variantName, note }: RiskReserveSummaryProps) {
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

  const inVariant = variantName !== undefined && (
    <>
      {' '}
      in <NameLabel>{variantName}</NameLabel>
    </>
  );
  const { effort, riskCount, notRatedCount, withoutImpactCount } = reserve;
  const info = (
    <Popover label="About the risk reserve" trigger={<InfoTrigger label="About the risk reserve" className={styles.Info} />}>
      {note}
    </Popover>
  );

  if (effort === null) {
    return (
      <div className={styles.Root}>
        <span className={styles.Text}>
          No risk reserve{inVariant} yet. {noReserveAdvice(withoutImpactCount)}
        </span>
        {info}
      </div>
    );
  }

  return (
    <div className={styles.Root}>
      <span className={cx(styles.Effort, styles.Text)}>
        {effortWithUnit('mh', effort)} risk reserve{inVariant}
      </span>
      {info}
      {(notRatedCount > 0 || withoutImpactCount > 0) && (
        <span className={styles.Details}>
          {notRatedCount > 0 && (
            <span>
              {formatNumber(notRatedCount)} of {formatNumber(riskCount)} not rated
            </span>
          )}
          {withoutImpactCount > 0 && <span>{formatNumber(withoutImpactCount)} without an impact in MH, because nothing is estimated</span>}
        </span>
      )}
    </div>
  );
}
