import { Link as RouterLink } from '@tanstack/react-router';
import { MatrixTable } from '@/components/ui/Field';
import { Link } from '@/components/ui/Link';
import { Prose, ProseTable } from '@/components/ui/Prose';
import { formatPercent } from '@/lib/numbers';
import { aboutText } from '../risks/riskEffort';
import { impactAxis, likelihoodAxis, riskCellOf } from '../risks/riskMatrix';
import { riskImpacts, riskLikelihoods } from '../risks/riskScales';
import {
  calculationText,
  certainText,
  impactText,
  introductionText,
  levelsText,
  likelihoodText,
  nothingEstimatedText,
  reserveText,
} from '../risks/riskTexts';
import styles from './RisksExplained.module.scss';

/** As in a list of steps; the matrix goes the other way */
const fromRareToLikely = [...riskLikelihoods].reverse();

export interface RisksExplainedProps {
  projectId: string;
  /** The expected effort of the project in man-hours: `null` when nothing is estimated, `undefined` while it is not known */
  expectedEffort: number | null | undefined;
}

/** How risks are rated and what follows from it, for reading only (FR-029). The scales and the matrix are those of the details of a risk */
export function RisksExplained({ projectId, expectedEffort }: RisksExplainedProps) {
  return (
    <div className={styles.Root}>
      <Prose>
        {introductionText(
          <Link href={`/projects/${projectId}/risks`} render={<RouterLink to="/projects/$projectId/risks" params={{ projectId }} />}>
            Risks
          </Link>,
        )}

        <h3>Likelihood</h3>
        {likelihoodText}
        <ProseTable label="Likelihoods">
          <thead>
            <tr>
              <th scope="col">Likelihood</th>
              <th scope="col">Used in calculations</th>
              <th scope="col">Explanation</th>
            </tr>
          </thead>
          <tbody>
            {fromRareToLikely.map(({ value, name, percent, explanation }) => (
              <tr key={value}>
                <th scope="row">{name}</th>
                <td>{formatPercent(percent)}</td>
                <td>{explanation}</td>
              </tr>
            ))}
          </tbody>
        </ProseTable>
        {certainText}

        <h3>Impact</h3>
        {impactText}
        <ProseTable label="Impacts">
          <thead>
            <tr>
              <th scope="col">Impact</th>
              <th scope="col">Used in calculations</th>
              {typeof expectedEffort === 'number' && <th scope="col">In this project</th>}
              <th scope="col">Explanation</th>
            </tr>
          </thead>
          <tbody>
            {riskImpacts.map(({ value, name, percent, explanation }) => (
              <tr key={value}>
                <th scope="row">{name}</th>
                <td>{formatPercent(percent)}</td>
                {typeof expectedEffort === 'number' && <td>{aboutText((expectedEffort * percent) / 100)}</td>}
                <td>{explanation}</td>
              </tr>
            ))}
          </tbody>
        </ProseTable>
        {expectedEffort === null && nothingEstimatedText}

        <h3>The matrix</h3>
      </Prose>
      <MatrixTable label="Levels of risks" rows={likelihoodAxis} columns={impactAxis(expectedEffort)} cellOf={riskCellOf} />
      <Prose>
        {levelsText}

        <h3>From a cell to MH</h3>
        {calculationText}

        <h3>Risk reserve</h3>
        {reserveText}
      </Prose>
    </div>
  );
}
