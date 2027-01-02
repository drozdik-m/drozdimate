import type { TextField, TextListRules, TextListTypes } from '../textList/pendingTexts';
import { oneGroup } from '../textList/textList';
import type { ModuleItem } from './moduleItem';
import { nextColor } from './nextColor';

export interface ModuleListTypes extends TextListTypes {
  item: ModuleItem;
  group: undefined;
  field: TextField;
  /** This list has only the operations every list has */
  own: never;
  /** A delete asks first and has no undo, so it is no change of the list */
  copy: never;
}

export const moduleRules: TextListRules<ModuleListTypes> = {
  grouping: oneGroup<ModuleItem>(),
  create: (id, text, _group, modules) => ({ id, text, color: nextColor(modules), description: '', version: '' }),
  applyOwn: (modules) => modules,
};
