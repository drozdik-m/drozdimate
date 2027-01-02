import { moduleOfBoundary, moduleOfRisk, modulesOfWorkItems, type EntryModule } from './entryModules';
import type { ProjectLists } from './variantNumbers';

/**
 * The entries that a variant with these modules contains (FR-024), or all of them without `moduleIds`, for "All work".
 * It needs the complete lists, because whether an item is a branch follows from all items.
 * A branch without a leaf in the variant is left out, so it never looks like a leaf and its kept estimate never counts.
 */
export function contentOf(moduleIds: readonly string[] | undefined, lists: ProjectLists): ProjectLists {
  if (moduleIds === undefined) {
    return lists;
  }
  const { workItems, risks, boundaries } = lists;
  const included = new Set(moduleIds);
  const isIncluded = (module: EntryModule | undefined) => module === undefined || included.has(module.moduleId);

  const ofWorkItems = modulesOfWorkItems(workItems);
  const parentOf = new Map(workItems.map(({ id, parentWorkItemId }) => [id, parentWorkItemId]));
  const branches = new Set(parentOf.values());
  const inVariant = new Set<string>();
  for (const { id } of workItems) {
    if (!branches.has(id) && isIncluded(ofWorkItems.get(id))) {
      // The leaf, and every branch above it that no other leaf has brought in yet
      for (let next: string | null | undefined = id; next && !inVariant.has(next); next = parentOf.get(next)) {
        inVariant.add(next);
      }
    }
  }

  return {
    workItems: workItems.filter(({ id }) => inVariant.has(id)),
    risks: risks.filter((risk) => isIncluded(moduleOfRisk(risk, ofWorkItems))),
    boundaries: boundaries.filter((boundary) => isIncluded(moduleOfBoundary(boundary))),
  };
}
