import type { SortableTreeGroup } from '@/components/ui/SortableTree';
import type { RowStatus } from '../changes/pendingChange';
import { shortText } from './shortText';
import type { TextItem } from './textList';

interface GroupOptions {
  id: string;
  label: string;
  collapsed?: boolean;
}

/** Entries of one group as `SortableTree` needs them for dragging. Rows that are not stored or are gone stay where they are */
export function draggableGroup(
  { id: groupId, label, collapsed = false }: GroupOptions,
  items: readonly TextItem[],
  statuses: ReadonlyMap<string, Pick<RowStatus, 'isNew' | 'isGone'>>,
): SortableTreeGroup {
  const present = items.filter(({ id }) => !statuses.get(id)?.isGone);
  return {
    id: groupId,
    label,
    collapsed,
    lastChildId: present[present.length - 1]?.id ?? null,
    rows: collapsed
      ? []
      : items.map(({ id, text }) => ({
          id,
          label: shortText(text),
          depth: 1,
          hasChildren: false,
          height: 0,
          disabled: statuses.get(id)?.isNew || statuses.get(id)?.isGone,
        })),
  };
}
