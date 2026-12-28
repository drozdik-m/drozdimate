import { describe, expect, it } from 'vitest';
import { impactOf, levelOf, likelihoodOf, riskImpacts, riskLikelihoods, riskResponses, type RiskLevel } from './riskScales';

describe('riskScales', () => {
  it('has the likelihoods of FR-008, the most likely first', () => {
    expect(riskLikelihoods.map(({ name, percent, explanation }) => [name, percent, explanation])).toEqual([
      ['Likely', 70, 'We would be surprised if it did not happen.'],
      ['Possible', 40, 'Almost as likely as not.'],
      ['Unlikely', 20, 'One in five projects like this one.'],
      ['Rare', 5, 'It has happened somewhere, but we do not expect it.'],
    ]);
  });

  it('has the impacts of FR-009, the smallest first', () => {
    expect(riskImpacts.map(({ name, percent, explanation }) => [name, percent, explanation])).toEqual([
      ['Minor', 1, 'Lost in the noise. Nobody would change the plan.'],
      ['Moderate', 3, 'Noticeable. Some work has to be moved.'],
      ['Major', 10, 'The plan or the budget has to be agreed again.'],
      ['Severe', 25, 'The project itself is in question.'],
    ]);
  });

  it('has the responses of FR-018', () => {
    expect(riskResponses.map(({ name, explanation }) => [name, explanation])).toEqual([
      ['Avoid', 'Change the plan so that it cannot happen.'],
      ['Reduce', 'Make it less likely or less harmful.'],
      ['Transfer', 'Let someone else carry it, such as a supplier or the client.'],
      ['Accept', 'Do nothing now and live with it if it happens.'],
    ]);
  });

  it('gives every cell the level of FR-010', () => {
    const rows = riskLikelihoods.map(({ value: likelihood }) => riskImpacts.map(({ value: impact }) => levelOf({ likelihood, impact })));

    expect(rows).toEqual([
      ['low', 'medium', 'high', 'high'],
      ['low', 'medium', 'high', 'high'],
      ['low', 'low', 'medium', 'high'],
      ['low', 'low', 'low', 'medium'],
    ]);
  });

  it('agrees with the limits of 1 % and 3 % of the expected effort', () => {
    const levelByShare = (percent: number): RiskLevel => (percent < 1 ? 'low' : percent <= 3 ? 'medium' : 'high');
    for (const likelihood of riskLikelihoods) {
      for (const impact of riskImpacts) {
        const share = (likelihood.percent * impact.percent) / 100;
        expect(levelOf({ likelihood: likelihood.value, impact: impact.value }), `${likelihood.name}, ${impact.name}`).toBe(levelByShare(share));
      }
    }
  });

  it('finds a step by its value', () => {
    expect([likelihoodOf('possible').name, impactOf('severe').percent]).toEqual(['Possible', 25]);
  });
});
