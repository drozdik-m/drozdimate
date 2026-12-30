import { Badge } from '@/components/ui/Badge';
import { formatPercent, withUnit } from '@/lib/numbers';
import type { Loadable } from '../api/loadable';
import { expectedText } from '../estimation/effort';
import { impactOf, levelOf, likelihoodOf, riskLevelNames } from '../risks/riskScales';
import { effortIn, effortWithUnit, unitNames, type EffortUnit } from '../summary/effortUnit';
import type { StandoutRisk, Standouts } from '../summary/projectSummary';
import styles from './CostliestRisks.module.scss';
import { EntryName, StandoutTable } from './StandoutTable';

export interface CostliestRisksProps {
  projectId: string;
  unit: EffortUnit;
  standouts: Loadable<Standouts<StandoutRisk>>;
}

/** The risks that cost the most on average, costliest first (015 FR-014, 016 FR-020) */
export function CostliestRisks({ projectId, unit, standouts }: CostliestRisksProps) {
  return (
    <StandoutTable
      label="Costliest on average"
      plural="risks"
      standouts={standouts}
      rowClassName={styles.Row}
      columns={[
        {
          name: 'Level',
          className: styles.Level,
          isText: true,
          hasNoLabel: true,
          render: ({ rating }) => (
            <Badge tone={levelOf(rating)}>
              {riskLevelNames[levelOf(rating)]} <span className={styles.SrOnly}>risk</span>
            </Badge>
          ),
        },
        {
          name: 'Risk',
          className: styles.Risk,
          kind: 'header',
          isText: true,
          render: ({ id, text, rating, impact }) => (
            <>
              <EntryName projectId={projectId} to="risks" hash={id && `risk-${id}`} className={styles.Text}>
                {text}
              </EntryName>{' '}
              <span className={styles.Rating}>
                {likelihoodOf(rating.likelihood).name} {formatPercent(likelihoodOf(rating.likelihood).percent)} × {impactOf(rating.impact).name}{' '}
                {effortWithUnit(unit, impact)}
              </span>
            </>
          ),
        },
        { name: `Extra effort ${unitNames[unit]}`, className: styles.Effort, kind: 'strong', render: ({ expected }) => effortIn(unit, expected) },
        { name: 'Of the project', className: styles.Share, kind: 'quiet', render: ({ shareOfProject }) => withUnit(expectedText(shareOfProject), '%') },
      ]}
    />
  );
}
