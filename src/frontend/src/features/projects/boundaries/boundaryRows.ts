import type { SortableTreeGroup } from '@/components/ui/SortableTree';
import type { Boundary } from '../api';
import { draggableGroup } from '../textList/draggableGroup';
import { boundaryTypes } from './boundaryTypes';
import type { BoundaryStatus } from './pendingBoundaries';

/** The groups as `BoundaryGroups` needs them for dragging */
export function rowsForDragging(
  boundaries: readonly Boundary[],
  statuses: ReadonlyMap<string, BoundaryStatus>,
  collapsed: ReadonlySet<string>,
): SortableTreeGroup[] {
  return boundaryTypes.map(({ type, heading }) =>
    draggableGroup(
      { id: type, label: heading, collapsed: collapsed.has(type) },
      boundaries.filter((boundary) => boundary.type === type),
      statuses,
    ),
  );
}
