import type { RiskCase, ShareStatus } from './projectSummary';

// Names that the Summary and the export share

export const shareStatusNames: Readonly<Record<ShareStatus, { tone: 'low' | 'medium' | 'high'; text: string }>> = {
  onTarget: { tone: 'low', text: 'On target' },
  bitOff: { tone: 'medium', text: 'A bit off' },
  farOff: { tone: 'high', text: 'Far off' },
};

export const riskCaseNames: Readonly<Record<RiskCase['kind'], string>> = {
  noneHappens: 'No risk',
  onAverage: 'On average',
  allHappen: 'Every risk',
};
