import type { Boundary, Risk, WorkItem } from '../api';
import { boundaryRules } from '../boundaries/pendingBoundaries';
import { riskRules } from '../risks/pendingRisks';
import type { ProjectLists } from './variantNumbers';

// Tests only. The id of an entry is its name, and so is that of a module

type Estimate = readonly [optimistic: number, mostLikely: number, pessimistic: number];

export const item = (name: string, parentWorkItemId: string | null, estimate: Estimate | null, moduleId: string | null = null): WorkItem => ({
  id: name,
  areaId: 'area',
  parentWorkItemId,
  name,
  description: '',
  version: 'v1',
  estimate: estimate && { optimistic: estimate[0], mostLikely: estimate[1], pessimistic: estimate[2] },
  estimateVersion: 'e1',
  moduleId,
  moduleVersion: 'm1',
});
export const risk = (id: string, values: Partial<Risk> = {}): Risk => ({ ...riskRules.create(id, id, undefined, []), ...values });
export const boundary = (id: string, moduleId: string | null): Boundary => ({ ...boundaryRules.create(id, id, 'exclusion', []), moduleId });

/** The project of FR-033. `VariantNumbersTests` of the server has the same one */
export const exampleProject: ProjectLists = {
  workItems: [
    item('User accounts', null, null),
    item('Database tables', 'User accounts', [8, 12, 16]),
    item('Login page', 'User accounts', [10, 16, 28], 'Sign-in'),
    item('Logout', 'User accounts', [2, 3, 4], 'Sign-in'),
    item('Profile picture', 'User accounts', [20, 30, 40], 'Profile picture'),
    item('Upload and crop', 'Profile picture', [10, 14, 24]),
    item('Image storage', 'Profile picture', [6, 8, 16]),
    item('Single sign-on', 'User accounts', [12, 20, 40], 'Single sign-on'),
  ],
  risks: [
    risk('1', { rating: { likelihood: 'possible', impact: 'major' } }),
    risk('2', { rating: { likelihood: 'unlikely', impact: 'moderate' }, impactMh: 20, moduleId: 'Profile picture' }),
    risk('3', { rating: { likelihood: 'possible', impact: 'minor' }, impactMh: 10, workItemId: 'Login page' }),
  ],
  boundaries: [],
};
