// Equal to RiskLikelihood, RiskImpact, RiskResponse and RiskRating in Drozdimate.Domain/Projects/Risks.
// The scales are the same in every project (FR-008 to FR-010, FR-018).

export type RiskLikelihood = 'rare' | 'unlikely' | 'possible' | 'likely';
export type RiskImpact = 'minor' | 'moderate' | 'major' | 'severe';
export type RiskResponse = 'avoid' | 'reduce' | 'transfer' | 'accept';
export type RiskLevel = 'low' | 'medium' | 'high';

/** The picked cell of the matrix */
export interface RiskRating {
  likelihood: RiskLikelihood;
  impact: RiskImpact;
}

export interface RiskScaleStep<Value extends string> {
  value: Value;
  name: string;
  /** In whole percent: a probability, or a share of the project's expected effort */
  percent: number;
  explanation: string;
}

/** From the most to the least likely, as the matrix shows them from top to bottom */
export const riskLikelihoods: readonly RiskScaleStep<RiskLikelihood>[] = [
  { value: 'likely', name: 'Likely', percent: 70, explanation: 'We would be surprised if it did not happen.' },
  { value: 'possible', name: 'Possible', percent: 40, explanation: 'Almost as likely as not.' },
  { value: 'unlikely', name: 'Unlikely', percent: 20, explanation: 'One in five projects like this one.' },
  { value: 'rare', name: 'Rare', percent: 5, explanation: 'It has happened somewhere, but we do not expect it.' },
];

/** From the smallest to the largest, as the matrix shows them from left to right */
export const riskImpacts: readonly RiskScaleStep<RiskImpact>[] = [
  { value: 'minor', name: 'Minor', percent: 1, explanation: 'Lost in the noise. Nobody would change the plan.' },
  { value: 'moderate', name: 'Moderate', percent: 3, explanation: 'Noticeable. Some work has to be moved.' },
  { value: 'major', name: 'Major', percent: 10, explanation: 'The plan or the budget has to be agreed again.' },
  { value: 'severe', name: 'Severe', percent: 25, explanation: 'The project itself is in question.' },
];

export const riskResponses: readonly { value: RiskResponse; name: string; explanation: string }[] = [
  { value: 'avoid', name: 'Avoid', explanation: 'Change the plan so that it cannot happen.' },
  { value: 'reduce', name: 'Reduce', explanation: 'Make it less likely or less harmful.' },
  { value: 'transfer', name: 'Transfer', explanation: 'Let someone else carry it, such as a supplier or the client.' },
  { value: 'accept', name: 'Accept', explanation: 'Do nothing now and live with it if it happens.' },
];

export const riskLevelNames: Readonly<Record<RiskLevel, string>> = { low: 'Low', medium: 'Medium', high: 'High' };

/** Medium starts at 1 % of the expected effort, High above 3 % (risk-texts.md). In the order of `riskImpacts` */
const levels: Readonly<Record<RiskLikelihood, readonly RiskLevel[]>> = {
  likely: ['low', 'medium', 'high', 'high'],
  possible: ['low', 'medium', 'high', 'high'],
  unlikely: ['low', 'low', 'medium', 'high'],
  rare: ['low', 'low', 'low', 'medium'],
};

const stepOf = <Value extends string>(steps: readonly RiskScaleStep<Value>[], value: Value) =>
  steps.find((step) => step.value === value) as RiskScaleStep<Value>;

export const likelihoodOf = (value: RiskLikelihood) => stepOf(riskLikelihoods, value);
export const impactOf = (value: RiskImpact) => stepOf(riskImpacts, value);

/** The level of a cell. It follows from the cell alone, never from a known impact */
export const levelOf = ({ likelihood, impact }: RiskRating): RiskLevel => levels[likelihood][riskImpacts.findIndex(({ value }) => value === impact)];
