import { CornerDownRight, Plus } from 'lucide-react';
import type { ModuleColor } from '../variants/moduleColors';
import styles from './ModuleChip.module.scss';
import { ModuleDot } from './ModuleDot';

/** What a row shows of the module of its entry. Pass the same object while nothing in it changes */
export interface RowModule {
  name: string;
  color: ModuleColor;
  /** The name of the work item whose module the entry follows, missing for its own */
  from?: string;
}

export interface ModuleChipProps {
  /** The name of the entry */
  entry: string;
  /** `null` when the entry has no module */
  module: RowModule | null;
  /** Opens the choice, or the note of a followed module, beside the button */
  onPress: (button: HTMLElement) => void;
}

const nameOf = (entry: string, module: RowModule | null) =>
  `Module of ${entry}: ${module === null ? 'none' : module.name}${module?.from === undefined ? '' : `, from ${module.from}`}`;

/**
 * The module of an entry (FR-020): a chip for its own, a quieter name after an arrow for one it follows,
 * and "+ Module" for none, which shows while the row is pointed at or has the focus.
 * Only a button, because a list can have a thousand of them. The list opens one choice beside the pressed one (018 research R-12).
 */
export function ModuleChip({ entry, module, onPress }: ModuleChipProps) {
  const state = module === null ? 'none' : module.from === undefined ? 'own' : 'followed';

  return (
    <button
      type="button"
      className={styles.Root}
      data-part="module"
      data-state={state}
      data-module-color={module?.color}
      aria-label={nameOf(entry, module)}
      aria-haspopup="dialog"
      onClick={(event) => onPress(event.currentTarget)}
    >
      <span className={styles.Chip}>
        {state === 'followed' && <CornerDownRight aria-hidden="true" />}
        {module === null ? <Plus aria-hidden="true" /> : <ModuleDot color={module.color} />}
        {/* The whole name on hover, as it may be cut off here. The button's own name has it for everyone else */}
        <span className={styles.Name} title={module?.name}>
          {module === null ? 'Module' : module.name}
        </span>
      </span>
    </button>
  );
}
