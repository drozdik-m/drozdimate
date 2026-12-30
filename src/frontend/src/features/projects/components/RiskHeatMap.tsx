import { Badge } from '@/components/ui/Badge';
import { MatrixTable } from '@/components/ui/Field';
import { Popover } from '@/components/ui/Popover';
import { impactAxis, likelihoodAxis, riskCellOf } from '../risks/riskMatrix';
import { riskLevelNames, riskResponses, type RiskLevel } from '../risks/riskScales';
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
}

/** Two rows of four fit the narrowest cell on a phone */
const maxDots = 8;

const levels: readonly RiskLevel[] = ['high', 'medium', 'low'];

const responseName = ({ response }: RatedRisk) => riskResponses.find(({ value }) => value === response)?.name ?? 'No response';

/** The matrix of the project's risks, each a dot in its cell. A cell opens the list of its risks (015 FR-017, FR-018) */
export function RiskHeatMap({ projectId, unit, risks: { rated, notRatedCount, countByLevel, projectEffort } }: RiskHeatMapProps) {
  return (
    <div className={styles.Root}>
      <div className={styles.Counts}>
        {levels.map((level) => (
          <Badge key={level} tone={level}>
            {countByLevel[level]} {riskLevelNames[level]}
          </Badge>
        ))}
        {notRatedCount > 0 && <Badge tone="muted">{notRatedCount} not rated</Badge>}
        <InfoNote label="About the risk matrix">
          <MatrixNote projectId={projectId} notRatedCount={notRatedCount} />
        </InfoNote>
      </div>
      <MatrixTable
        label="Risks by likelihood and impact"
        rows={likelihoodAxis}
        columns={impactAxis(projectEffort, unit)}
        cellOf={riskCellOf}
        renderCell={(cell, row, column) => {
          const inCell = rated.filter(({ rating }) => rating.likelihood === row.value && rating.impact === column.value);
          if (inCell.length === 0) {
            return <span className={styles.Empty}>{cell.label}</span>;
          }
          const name = `${row.name}, ${column.name}, ${cell.label}: ${inCell.length} ${wordFor(inCell.length, 'risk', 'risks')}`;
          return (
            // The popover opens from the whole cell, so the dots can be small
            <Popover
              label={name}
              trigger={
                <button type="button" aria-label={name} className={styles.Cell}>
                  <span className={styles.Dots}>
                    {inCell.slice(0, maxDots).map(({ key }) => (
                      <span key={key} className={styles.Dot} />
                    ))}
                  </span>
                  <span>{inCell.length > maxDots ? `${inCell.length} risks` : cell.label}</span>
                </button>
              }
            >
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
    </div>
  );
}
