import type { ComboboxOption } from '@/components/ui/Field';
import type { Boundary, ProjectArea, Risk, WorkItem } from '../api';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import { shortText } from '../textList/shortText';
import { placedWorkItems } from '../workItems/workItemTree';

// Rows are known by their keys, links by the ids of the server. `idOf` tells the id of a row, `undefined` while it is not stored

export type IdOf = (key: string) => string | undefined;

/** The work items to choose from, in the order of their section, each with its place */
export function workItemOptions(items: readonly WorkItem[], areas: readonly Pick<ProjectArea, 'id' | 'name'>[], idOf: IdOf): ComboboxOption[] {
  return placedWorkItems(items, areas).flatMap(({ item, place }) => {
    const value = idOf(item.id);
    return value === undefined ? [] : [{ value, label: item.name, context: place }];
  });
}

/** The boundaries to choose from, by type */
export const boundaryOptions = (boundaries: readonly Boundary[], idOf: IdOf): ComboboxOption[] =>
  boundaryTypes.flatMap(({ type, heading }) =>
    boundaries
      .filter((boundary) => boundary.type === type)
      .flatMap(({ id, text }) => {
        const value = idOf(id);
        return value === undefined ? [] : [{ value, label: shortText(text), group: heading }];
      }),
  );

/** How many risks are linked to a work item of an area, on any level (FR-022) */
export function countLinkedRisks(risks: readonly Risk[], items: readonly WorkItem[], areaId: string): number {
  const ids = new Set(items.filter((item) => item.areaId === areaId).map(({ id }) => id));
  return risks.filter(({ workItemId }) => workItemId !== null && ids.has(workItemId)).length;
}
