import type { ThreePointEstimate, WorkItem } from '../api';
import { effortOf, rangeOf, type EffortRange, type EffortSums, type ItemEffort, type SettingsInUse } from '../estimation/effort';
import { statusOf, type WorkItemStatus } from './pendingWorkItems';

/** What an area or the project adds up to. The sums are 0 when nothing is estimated */
export interface WorkItemTotal extends EffortSums {
  /** Covers the estimated items only; missing when nothing is estimated */
  range?: EffortRange;
}

export interface WorkItemTotals {
  /** By the id of the branch */
  branches: ReadonlyMap<string, EffortSums>;
  /** By the id of the area; one without items is missing */
  areas: ReadonlyMap<string, WorkItemTotal>;
  project: WorkItemTotal;
}

/** The expected effort; `null` when nothing is estimated, which is not the same as 0 */
export const expectedOf = ({ leafCount, missingCount, expected }: EffortSums): number | null => (missingCount === leafCount ? null : expected);

const noSums = (): EffortSums => ({ leafCount: 0, missingCount: 0, optimistic: 0, mostLikely: 0, pessimistic: 0, expected: 0 });

/** Adds one leaf to what is above it */
function addLeaf(sums: EffortSums, estimate: ThreePointEstimate | null, expected: number) {
  sums.leafCount += 1;
  sums.missingCount += estimate ? 0 : 1;
  sums.expected += expected;
  if (estimate) {
    sums.optimistic += estimate.optimistic;
    sums.mostLikely += estimate.mostLikely;
    sums.pessimistic += estimate.pessimistic;
  }
}

const isSame = (a: EffortSums, b: EffortSums) =>
  a.leafCount === b.leafCount &&
  a.missingCount === b.missingCount &&
  a.optimistic === b.optimistic &&
  a.mostLikely === b.mostLikely &&
  a.pessimistic === b.pessimistic &&
  a.expected === b.expected;

/**
 * Adds up the estimates of the leaves in one walk over the items on screen, which include the changes on their way.
 * Kept estimates of branches do not count, nor do rows of items that are gone.
 * Sums that did not change since `previous` stay the same objects, so their rows need not render again (research R-17).
 */
export function totalWorkItems(
  items: readonly WorkItem[],
  settings: SettingsInUse,
  statuses: ReadonlyMap<string, WorkItemStatus> = new Map(),
  previous?: WorkItemTotals,
): WorkItemTotals {
  const present = items.filter((item) => !statusOf(statuses, item.id).isGone);
  const parentOf = new Map(present.map((item) => [item.id, item.parentWorkItemId]));
  const branches = new Map<string, EffortSums>();
  for (const { parentWorkItemId } of present) {
    if (parentWorkItemId !== null) {
      branches.set(parentWorkItemId, noSums());
    }
  }

  const areas = new Map<string, WorkItemTotal>();
  const project: WorkItemTotal = noSums();
  const effortsByTotal = new Map<WorkItemTotal, ItemEffort[]>();
  for (const { id, areaId, parentWorkItemId, estimate } of present) {
    if (branches.has(id)) {
      continue;
    }
    const area = areas.get(areaId) ?? noSums();
    areas.set(areaId, area);
    const effort = estimate && effortOf(estimate, settings);
    const expected = effort?.expected ?? 0;
    for (const total of [area, project]) {
      addLeaf(total, estimate, expected);
      if (effort) {
        const efforts = effortsByTotal.get(total) ?? [];
        effortsByTotal.set(total, efforts);
        efforts.push(effort);
      }
    }
    for (let parent = parentWorkItemId; parent !== null; parent = parentOf.get(parent) ?? null) {
      const sums = branches.get(parent);
      if (!sums) {
        break;
      }
      addLeaf(sums, estimate, expected);
    }
  }

  for (const [total, efforts] of effortsByTotal) {
    total.range = rangeOf(efforts, settings);
  }
  for (const [id, sums] of branches) {
    const before = previous?.branches.get(id);
    if (before && isSame(before, sums)) {
      branches.set(id, before);
    }
  }
  return { branches, areas, project };
}
