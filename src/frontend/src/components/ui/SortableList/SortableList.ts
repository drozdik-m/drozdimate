import { SortableListHandle, SortableListItem, SortableListRoot } from './SortableListParts';

export type { SortableListHandleProps, SortableListItemProps, SortableListRootProps, SortableMove } from './SortableListParts';

/** A reorderable list: `Root`, `Item` and `Handle` */
export const SortableList = {
  Root: SortableListRoot,
  Item: SortableListItem,
  Handle: SortableListHandle,
};
