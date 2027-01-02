import type { TextItem } from '../textList/textList';
import type { ModuleColor } from './moduleColors';

/** A module as its list shows it. Its name is the text of the entry, so the list works like those of risks and boundaries (018 research R-10) */
export interface ModuleItem extends TextItem {
  color: ModuleColor;
}
