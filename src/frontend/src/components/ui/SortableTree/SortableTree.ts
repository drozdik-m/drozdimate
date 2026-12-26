import { SortableTreeFullRow, SortableTreeGroupPart, SortableTreeHandle, SortableTreeItem, SortableTreeRoot } from './SortableTreeParts';

export type {
  SortableTreeFullRowProps,
  SortableTreeGroupProps,
  SortableTreeHandleProps,
  SortableTreeItemProps,
  SortableTreeRootProps,
  SortableTreeSemantics,
} from './SortableTreeParts';
export type { SortableTreeGroup, SortableTreeRow } from './projectDrop';
export type { SortableTreeMove } from './treeDrag';

/** A tree of rows in groups whose items move with their subtrees: `Root`, `Group`, `Item`, `Handle` and, in tables, `FullRow` */
export const SortableTree = {
  Root: SortableTreeRoot,
  Group: SortableTreeGroupPart,
  Item: SortableTreeItem,
  Handle: SortableTreeHandle,
  FullRow: SortableTreeFullRow,
};
