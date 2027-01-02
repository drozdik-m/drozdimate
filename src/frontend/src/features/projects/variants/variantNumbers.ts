import type { Boundary, Project, Risk, WorkItem } from '../api';
import { expectedEffort, type EffortRange } from '../estimation/effort';
import { reserveOf } from '../risks/riskEffort';
import { estimateOf } from '../summary/projectSummary';
import { expectedOf, totalWorkItems } from '../workItems/workItemTotals';
import { moduleOfBoundary, moduleOfRisk, modulesOfWorkItems } from './entryModules';
import { contentOf } from './variantContent';

/** What has a module, its own or a followed one. Work items are counted without branches (FR-006) */
export interface ModuleNumbers {
  /** The expected effort in man-hours, `null` while nothing is estimated */
  effort: number | null;
  notEstimatedCount: number;
  workItemCount: number;
  riskCount: number;
  boundaryCount: number;
}

/** An expected effort with its range, in man-hours */
export interface TotalEffort extends EffortRange {
  expected: number;
}

/** The totals of one variant (FR-010) */
export interface VariantNumbers {
  /** `null` while nothing in it is estimated */
  effort: TotalEffort | null;
  withWarranty: TotalEffort | null;
  /** `null` when no risk in it has an expected extra effort */
  reserve: number | null;
  notEstimatedCount: number;
}

/** The entries of a project. A risk names its work item by the id that the item has in this list */
export interface ProjectLists {
  workItems: readonly WorkItem[];
  risks: readonly Risk[];
  boundaries: readonly Boundary[];
}

const noNumbers = (): ModuleNumbers => ({ effort: null, notEstimatedCount: 0, workItemCount: 0, riskCount: 0, boundaryCount: 0 });

/** What each module takes, by its id (FR-006). One without an entry is missing. Kept estimates of branches do not count */
export function numbersOfModules({ workItems, risks, boundaries }: ProjectLists): ReadonlyMap<string, ModuleNumbers> {
  const numbers = new Map<string, ModuleNumbers>();
  const numbersOf = (moduleId: string) => {
    const known = numbers.get(moduleId) ?? noNumbers();
    numbers.set(moduleId, known);
    return known;
  };

  const ofWorkItems = modulesOfWorkItems(workItems);
  const branches = new Set(workItems.map(({ parentWorkItemId }) => parentWorkItemId));
  for (const { id, estimate } of workItems) {
    const module = branches.has(id) ? undefined : ofWorkItems.get(id);
    if (module) {
      const sums = numbersOf(module.moduleId);
      sums.workItemCount += 1;
      if (estimate) {
        sums.effort = (sums.effort ?? 0) + expectedEffort(estimate);
      } else {
        sums.notEstimatedCount += 1;
      }
    }
  }
  for (const risk of risks) {
    const module = moduleOfRisk(risk, ofWorkItems);
    if (module) {
      numbersOf(module.moduleId).riskCount += 1;
    }
  }
  for (const boundary of boundaries) {
    const module = moduleOfBoundary(boundary);
    if (module) {
      numbersOf(module.moduleId).boundaryCount += 1;
    }
  }
  return numbers;
}

/** Of a module without an entry. One object, so its row need not render again */
export const noModuleNumbers: ModuleNumbers = noNumbers();

/** The expected effort of the work without a module, `null` while nothing in it is estimated */
export function sharedEffortOf({ workItems }: ProjectLists): number | null {
  const ofWorkItems = modulesOfWorkItems(workItems);
  const branches = new Set(workItems.map(({ parentWorkItemId }) => parentWorkItemId));
  const efforts = workItems.flatMap(({ id, estimate }) => (estimate && !branches.has(id) && !ofWorkItems.has(id) ? [expectedEffort(estimate)] : []));
  return efforts.length === 0 ? null : efforts.reduce((sum, effort) => sum + effort, 0);
}

/** What a variant with these modules takes (FR-010), calculated as on the Summary */
export function numbersOfVariant(moduleIds: readonly string[], lists: ProjectLists, { estimation, warranty }: Pick<Project, 'estimation' | 'warranty'>): VariantNumbers {
  const { workItems, risks } = contentOf(moduleIds, lists);
  const total = totalWorkItems(workItems, estimation).project;
  const { final, missingCount } = estimateOf(total, warranty.percent);
  return {
    effort: final?.withoutWarranty ?? null,
    withWarranty: final?.withWarranty ?? null,
    reserve: reserveOf(risks, expectedOf(total)).effort,
    notEstimatedCount: missingCount,
  };
}

/** Takes the objects of `previous` where nothing changed, so their rows and cards need not render again */
export function keepEqual<Numbers extends ModuleNumbers | VariantNumbers>(
  numbers: ReadonlyMap<string, Numbers>,
  previous: ReadonlyMap<string, Numbers> | undefined,
): ReadonlyMap<string, Numbers> {
  return new Map(
    [...numbers].map(([id, now]) => {
      const before = previous?.get(id);
      return [id, JSON.stringify(now) === JSON.stringify(before) ? (before ?? now) : now];
    }),
  );
}
