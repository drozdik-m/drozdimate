import type { SortableTreeGroup } from '@/components/ui/SortableTree';
import type { Boundary } from '../api';
import type { BoundaryStatus } from './pendingBoundaries';
import { boundaryTypes } from './boundaryTypes';
import { shortText } from './shortText';

/** The groups as `BoundaryGroups` needs them for dragging. Rows that are not stored or are gone stay where they are */
export function rowsForDragging(
  boundaries: readonly Boundary[],
  statuses: ReadonlyMap<string, BoundaryStatus>,
  collapsed: ReadonlySet<string>,
): SortableTreeGroup[] {
  return boundaryTypes.map(({ type, heading }) => {
    const ofType = boundaries.filter((boundary) => boundary.type === type);
    const isCollapsed = collapsed.has(type);
    const present = ofType.filter(({ id }) => !statuses.get(id)?.isGone);
    return {
      id: type,
      label: heading,
      collapsed: isCollapsed,
      lastChildId: present[present.length - 1]?.id ?? null,
      rows: isCollapsed
        ? []
        : ofType.map(({ id, text }) => ({
            id,
            label: shortText(text),
            depth: 1,
            hasChildren: false,
            height: 0,
            disabled: statuses.get(id)?.isNew || statuses.get(id)?.isGone,
          })),
    };
  });
}
