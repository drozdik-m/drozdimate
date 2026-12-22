import { SortableTreeGroupPart, SortableTreeHandle, SortableTreeItem, SortableTreeRoot } from './SortableTreeParts';

export type { SortableTreeGroupProps, SortableTreeHandleProps, SortableTreeItemProps, SortableTreeRootProps } from './SortableTreeParts';
export type { SortableTreeGroup, SortableTreeRow } from './projectDrop';
export type { SortableTreeMove } from './treeDrag';

/** A tree of rows in groups whose items move with their subtrees: `Root`, `Group`, `Item` and `Handle` */
export const SortableTree = {
  Root: SortableTreeRoot,
  Group: SortableTreeGroupPart,
  Item: SortableTreeItem,
  Handle: SortableTreeHandle,
};
