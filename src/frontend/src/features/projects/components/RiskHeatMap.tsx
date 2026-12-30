import type { ReactNode } from 'react';
import { MatrixTable } from '@/components/ui/Field';
import { Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import { matrixImpactText } from '../risks/riskEffort';
import { impactAxis, likelihoodAxis, riskCellOf } from '../risks/riskMatrix';
import { riskResponses, type RiskImpact, type RiskLikelihood } from '../risks/riskScales';
import { effortWithUnit, type EffortUnit } from '../summary/effortUnit';
import { MatrixNote } from '../summary/notes';
import type { RatedRisk, RiskOverview } from '../summary/projectSummary';
import { wordFor } from '../summary/words';
import { InfoNote } from './InfoNote';
import { SectionLink } from './SectionLink';
import styles from './RiskHeatMap.module.scss';

export interface RiskHeatMapProps {
  projectId: string;
  unit: EffortUnit;
  risks: RiskOverview;
  /** Stands beside the matrix where both fit, else below it */
  aside?: ReactNode;
}

/** More are a "+", so a cell stays as large as its neighbors */
const maxDots = 5;

const responseName = ({ response }: RatedRisk) => riskResponses.find(({ value }) => value === response)?.name ?? 'No response';

/** The matrix of the project's risks, each a dot in its cell. A cell opens the list of its risks (015 FR-018, 016 FR-021) */
export function RiskHeatMap({ projectId, unit, risks: { rated, notRatedCount, projectEffort }, aside }: RiskHeatMapProps) {
  const risksIn = (likelihood: RiskLikelihood, impact: RiskImpact) =>
    rated.filter(({ rating }) => rating.likelihood === likelihood && rating.impact === impact);

  return (
    <div className={styles.Root}>
      <div className={cx(styles.Columns, aside !== undefined && styles.WithAside)}>
        <MatrixTable
          label="Risks by likelihood and impact"
          rows={likelihoodAxis}
          columns={impactAxis(projectEffort, (effort) => matrixImpactText(effort, unit))}
          info={
            <InfoNote label="About the risk matrix">
              <MatrixNote projectId={projectId} notRatedCount={notRatedCount} />
            </InfoNote>
          }
          cellOf={(likelihood, impact) => ({ ...riskCellOf(likelihood, impact), isPale: risksIn(likelihood, impact).length === 0 })}
          renderCell={(cell, row, column) => {
            const inCell = risksIn(row.value, column.value);
            if (inCell.length === 0) {
              return <span className={styles.Empty}>{cell.label}</span>;
            }
            const count = `${formatNumber(inCell.length)} ${wordFor(inCell.length, 'risk', 'risks')}`;
            const name = `${row.name}, ${column.name}, ${cell.label}: ${count}`;
            return (
              // The popover opens from the whole cell, so the dots can be small
              <Popover
                label={name}
                trigger={
                  <button type="button" aria-label={name} className={styles.Cell}>
                    <span className={styles.Dots} aria-hidden="true">
                      {inCell.slice(0, maxDots).map(({ key }) => (
                        <span key={key} className={styles.Dot} />
                      ))}
                      {inCell.length > maxDots && <span className={styles.More}>+</span>}
                    </span>
                    <span>{cell.label}</span>
                  </button>
                }
              >
                <p className={styles.Count}>{count}</p>
                <ul className={styles.List}>
                  {inCell.map((risk) => (
                    <li key={risk.key}>
                      {risk.id ? (
                        <SectionLink projectId={projectId} to="risks" hash={`risk-${risk.id}`}>
                          {risk.text}
                        </SectionLink>
                      ) : (
                        risk.text
                      )}
                      <span className={styles.Details}>
                        {risk.expected !== null && `${effortWithUnit(unit, risk.expected)} expected extra effort · `}
                        {responseName(risk)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Popover>
            );
          }}
        />
        {aside}
      </div>
    </div>
  );
}
