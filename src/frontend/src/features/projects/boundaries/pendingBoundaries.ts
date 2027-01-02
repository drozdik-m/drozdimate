import type { Boundary, BoundaryType, DeletedBoundary } from '../api';
import type { PendingOperation } from '../changes/pendingChange';
import type { TextField, TextListRules, TextListTypes, TextListView, TextStatus } from '../textList/pendingTexts';
import { byType, changeBoundaryType } from './boundaryList';

/** A move from the menu, to the end of another group */
export interface ChangeTypeOperation extends PendingOperation {
  kind: 'type';
  type: BoundaryType;
}

export interface BoundaryListTypes extends TextListTypes {
  item: Boundary;
  group: BoundaryType;
  field: TextField;
  own: ChangeTypeOperation;
  copy: DeletedBoundary;
}

export type BoundaryStatus = TextStatus;
export type BoundariesView = TextListView<BoundaryListTypes>;

export const boundaryRules: TextListRules<BoundaryListTypes> = {
  grouping: byType,
  create: (id, text, type) => ({ id, type, text, description: '', sourceDocumentId: null, version: '', moduleId: null, moduleVersion: '' }),
  applyOwn: (boundaries, { key, type }) => changeBoundaryType(boundaries, key, type),
};
