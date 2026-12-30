import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { formatNumber } from '@/lib/numbers';

export interface UndoEntry {
  id: string;
  /** What was deleted, such as `"Login" and 7 items under it` */
  title: string;
  /** The undo is on its way */
  restoring: boolean;
  /** Why it cannot be undone */
  unavailable?: string;
}

export interface UndoDeleteMenuProps {
  /** The deletes of this visit, newest first */
  entries: readonly UndoEntry[];
  onUndo: (id: string) => void;
}

/** Every delete of this visit, each restorable on its own (005 FR-026) */
export function UndoDeleteMenu({ entries, onUndo }: UndoDeleteMenuProps) {
  return (
    <Menu
      actionsMoveFocus
      trigger={
        <Button variant="secondary" size="sm" iconStart={<Undo2 />} disabled={entries.length === 0} focusableWhenDisabled>
          Undo delete{entries.length > 0 && ` (${formatNumber(entries.length)})`}
        </Button>
      }
    >
      {entries.map(({ id, title, restoring, unavailable }) => (
        <MenuItem
          key={id}
          icon={<Undo2 />}
          disabled={restoring || unavailable !== undefined}
          note={restoring ? 'Restoring…' : unavailable}
          onSelect={() => onUndo(id)}
        >
          {title}
        </MenuItem>
      ))}
    </Menu>
  );
}
