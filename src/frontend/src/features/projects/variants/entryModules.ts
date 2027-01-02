// Which module an entry has: its own, or the one of the entry it follows (FR-015 to FR-017). The rules of `WorkBreakdown` and `RiskList` in the domain

/** What decides the module of a work item */
export interface PlacedItem {
  id: string;
  parentWorkItemId: string | null;
  /** The own module */
  moduleId: string | null;
}

/** The module of an entry */
export interface EntryModule {
  moduleId: string;
  /** The work item whose module the entry follows, `null` for its own */
  from: string | null;
}

/** The modules of all work items by item. Items without one are missing */
export function modulesOfWorkItems(items: readonly PlacedItem[]): ReadonlyMap<string, EntryModule> {
  const byId = new Map(items.map((item) => [item.id, item]));
  const modules = new Map<string, EntryModule | undefined>();

  // Each item is looked at once, because there can be 1,000 of them
  const visit = ({ id, parentWorkItemId, moduleId }: PlacedItem): EntryModule | undefined => {
    if (modules.has(id)) {
      return modules.get(id);
    }
    // A broken answer with a circle ends here
    modules.set(id, undefined);
    const parent = parentWorkItemId === null ? undefined : byId.get(parentWorkItemId);
    const above = parent && visit(parent);
    const found = moduleId !== null ? { moduleId, from: null } : above && { moduleId: above.moduleId, from: above.from ?? parent.id };
    modules.set(id, found);
    return found;
  };

  items.forEach(visit);
  return new Map([...modules].filter((entry): entry is [string, EntryModule] => entry[1] !== undefined));
}

/** A risk follows the work item it is linked to, if that has a module. Otherwise its own module counts */
export function moduleOfRisk(
  { moduleId, workItemId }: { moduleId: string | null; workItemId: string | null },
  ofWorkItems: ReadonlyMap<string, EntryModule>,
): EntryModule | undefined {
  const followed = workItemId === null ? undefined : ofWorkItems.get(workItemId);
  return followed && workItemId !== null ? { moduleId: followed.moduleId, from: followed.from ?? workItemId } : moduleOfBoundary({ moduleId });
}

/** A boundary follows nothing */
export function moduleOfBoundary({ moduleId }: { moduleId: string | null }): EntryModule | undefined {
  return moduleId === null ? undefined : { moduleId, from: null };
}

/** The items below an item that have an own module. They lose it when the item gets one, in the order of the list */
export function ownModulesBelow<Item extends PlacedItem>(items: readonly Item[], id: string): Item[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const isBelow = ({ parentWorkItemId }: PlacedItem, steps = 0): boolean => {
    const parent = parentWorkItemId === null ? undefined : byId.get(parentWorkItemId);
    return parent !== undefined && steps < items.length && (parent.id === id || isBelow(parent, steps + 1));
  };
  return items.filter((item) => item.moduleId !== null && isBelow(item));
}

/** The items that lose their own module when an item moves below `parentId`: itself and everything below it, if the new parent has or follows a module */
export function ownModulesLostByMove<Item extends PlacedItem>(items: readonly Item[], id: string, parentId: string | null): Item[] {
  if (parentId === null || !modulesOfWorkItems(items).has(parentId)) {
    return [];
  }
  return [...items.filter((item) => item.id === id && item.moduleId !== null), ...ownModulesBelow(items, id)];
}
