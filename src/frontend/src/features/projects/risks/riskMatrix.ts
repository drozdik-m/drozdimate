import type { MatrixAxis, MatrixCell } from '@/components/ui/Field';
import { formatPercent } from '@/lib/numbers';
import { aboutText } from './riskEffort';
import { levelOf, riskImpacts, riskLevelNames, riskLikelihoods, type RiskImpact, type RiskLikelihood } from './riskScales';

/** The likelihoods as the rows of the matrix */
export const likelihoodAxis: MatrixAxis<RiskLikelihood> = {
  title: 'Likelihood',
  description: 'during this project',
  headings: riskLikelihoods.map(({ percent, ...step }) => ({ ...step, detail: formatPercent(percent) })),
};

/**
 * The impacts as the columns of the matrix, with what each means here, as `noteOf` writes it.
 * The expected effort is `null` when nothing is estimated and `undefined` while it is not known.
 */
export const impactAxis = (expectedEffort: number | null | undefined, noteOf: (effort: number) => string = aboutText): MatrixAxis<RiskImpact> => ({
  title: 'Impact',
  description: 'extra effort if it happens',
  headings: riskImpacts.map(({ percent, ...step }) => ({
    ...step,
    detail: formatPercent(percent),
    note: typeof expectedEffort === 'number' ? noteOf((expectedEffort * percent) / 100) : undefined,
  })),
});

export function riskCellOf(likelihood: RiskLikelihood, impact: RiskImpact): MatrixCell {
  const level = levelOf({ likelihood, impact });
  return { tone: level, label: riskLevelNames[level] };
}
