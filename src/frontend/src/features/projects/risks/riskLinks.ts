import type { ComboboxOption } from '@/components/ui/Field';
import type { Boundary, ProjectArea, Risk, WorkItem } from '../api';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import { shortText } from '../textList/shortText';
import { flattenWorkItems, rowsOfArea } from '../workItems/workItemTree';

// Rows are known by their keys, links by the ids of the server. `idOf` tells the id of a row, `undefined` while it is not stored

type IdOf = (key: string) => string | undefined;

const nothingCollapsed: ReadonlySet<string> = new Set();

/** The work items to choose from, in the order of their section. Names repeat, so each says where it is, such as "Integrations › Payment gateway" */
export function workItemOptions(items: readonly WorkItem[], areas: readonly Pick<ProjectArea, 'id' | 'name'>[], idOf: IdOf): ComboboxOption[] {
  const rowsByArea = flattenWorkItems(items, nothingCollapsed);
  return areas.flatMap((area) => {
    const path = [area.name];
    return rowsOfArea(rowsByArea, area.id).rows.flatMap(({ item, level }) => {
      path.length = level;
      const context = path.join(' › ');
      path.push(item.name);
      const value = idOf(item.id);
      return value === undefined ? [] : [{ value, label: item.name, context }];
    });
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
