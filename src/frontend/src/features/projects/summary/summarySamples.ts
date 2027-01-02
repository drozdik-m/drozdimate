import { plainNumber } from '@/lib/numbers';
import { testProject } from '@/test/testProject';
import type { ProjectAreas, Risk, ThreePointEstimate, WorkItem } from '../api';
import { defaultEstimation } from '../limits';
import type { RiskImpact, RiskLikelihood } from '../risks/riskScales';
import { summarize, type SummarySources } from './projectSummary';

// Projects for tests and stories of the Summary. Like SummarySamples on the server

/** Every entry is stored */
export const idOf = (key: string): string | undefined => key;

export function areasWith(...targets: number[]): ProjectAreas {
  const shareTotal = targets.reduce((sum, target) => sum + target, 0);
  return {
    version: 'v1',
    shareTotal,
    sharesComplete: shareTotal === 100,
    items: targets.map((targetWorkloadShare, index) => ({
      id: `area-${plainNumber(index + 1)}`,
      name: `Area ${plainNumber(index + 1)}`,
      description: '',
      targetWorkloadShare,
      position: index + 1,
      version: 'v1',
    })),
  };
}

export type Numbers = readonly [optimistic: number, mostLikely: number, pessimistic: number];

const toThreePoints = ([optimistic, mostLikely, pessimistic]: Numbers): ThreePointEstimate => ({ optimistic, mostLikely, pessimistic });

/** An item of `area-1`, whose id is its name */
export const workItem = (name: string, numbers: Numbers | null, values: Partial<WorkItem> = {}): WorkItem => ({
  id: name,
  areaId: 'area-1',
  parentWorkItemId: null,
  name,
  description: '',
  version: 'v1',
  estimate: numbers && toThreePoints(numbers),
  estimateVersion: 'v1',
  moduleId: null,
  moduleVersion: 'v1',
  ...values,
});

/** An item without a gap */
export const exactly = (effort: number, values?: Partial<WorkItem>): WorkItem => workItem(`Exactly ${plainNumber(effort)}`, [effort, effort, effort], values);

/** A risk whose id is its text */
export const riskOf = (text: string, cell: readonly [RiskLikelihood, RiskImpact] | null, values: Partial<Risk> = {}): Risk => ({
  id: text,
  text,
  description: '',
  rating: cell && { likelihood: cell[0], impact: cell[1] },
  impactMh: null,
  response: null,
  responseNote: '',
  workItemId: null,
  boundaryId: null,
  version: 'v1',
  moduleId: null,
  moduleVersion: 'v1',
  ...values,
});

export interface SampleLists {
  areas?: ProjectAreas;
  workItems?: readonly WorkItem[];
  risks?: readonly Risk[];
  warranty?: number;
}

/** Sources with the default settings and everything loaded. The lists are empty unless they are given */
export const sourcesOf = ({ areas = areasWith(100), workItems = [], risks = [], warranty = 20 }: SampleLists): SummarySources => ({
  variant: null,
  project: { estimation: { ...defaultEstimation, version: 'v1' }, warranty: { percent: warranty, version: 'v1' } },
  areas,
  workItems: { items: workItems, statuses: new Map(), idOf },
  risks: { items: risks, idOf },
  boundaries: { items: [], idOf },
  documents: [],
  modules: [],
});

export const testProjectSources: SummarySources = {
  variant: null,
  project: testProject.project,
  areas: testProject.areas,
  workItems: { items: testProject.workItems, statuses: new Map(), idOf },
  risks: { items: testProject.risks, idOf },
  boundaries: { items: testProject.boundaries, idOf },
  documents: testProject.documents.items,
  modules: testProject.modules,
};

/** The numbers of FR-028 */
export const testProjectSummary = summarize(testProjectSources);
