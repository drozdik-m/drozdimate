import type { MatrixAxis, MatrixCell } from '@/components/ui/Field';
import type { EffortUnit } from '../summary/effortUnit';
import { aboutText } from './riskEffort';
import { levelOf, riskImpacts, riskLevelNames, riskLikelihoods, type RiskImpact, type RiskLikelihood } from './riskScales';

/** The likelihoods as the rows of the matrix */
export const likelihoodAxis: MatrixAxis<RiskLikelihood> = {
  title: 'Likelihood',
  description: 'during this project',
  headings: riskLikelihoods.map(({ percent, ...step }) => ({ ...step, detail: `${percent} %` })),
};

/** The impacts as the columns of the matrix, with what each means here. `null` when nothing is estimated, `undefined` while it is not known */
export const impactAxis = (expectedEffort: number | null | undefined, unit: EffortUnit = 'mh'): MatrixAxis<RiskImpact> => ({
  title: 'Impact',
  description: 'extra effort if it happens',
  headings: riskImpacts.map(({ percent, ...step }) => ({
    ...step,
    detail: `${percent} %`,
    note: typeof expectedEffort === 'number' ? aboutText((expectedEffort * percent) / 100, unit) : undefined,
  })),
});

export function riskCellOf(likelihood: RiskLikelihood, impact: RiskImpact): MatrixCell {
  const level = levelOf({ likelihood, impact });
  return { tone: level, label: riskLevelNames[level] };
}
