import { GripVertical } from 'lucide-react';
import { Button as BaseButton } from '@base-ui/react/button';
import { cx } from '@/lib/cx';
import styles from './SortableParts.module.scss';

// The parts SortableList and SortableTree share. They look the same in both, so people learn one way of moving.

export interface SortableHandleButtonProps {
  handleRef: (element: Element | null) => void;
  /** The name of the item it moves */
  label: string;
  /** The id of the element that explains the keys */
  instructionsId: string;
  disabled: boolean;
  className?: string;
  /** Set by lists that track the drag themselves; otherwise dnd-kit sets it */
  pressed?: boolean;
}

/**
 * The grip that moves its item: a quiet grip, not a pressable button, that tints on hover.
 * It is the only part that captures touch, so swiping anywhere else still scrolls the page.
 */
export function SortableHandleButton({ handleRef, label, instructionsId, disabled, className, pressed }: SortableHandleButtonProps) {
  return (
    <BaseButton
      ref={handleRef}
      aria-label={`Move ${label}`}
      className={cx(styles.Handle, className)}
      aria-describedby={instructionsId}
      aria-pressed={pressed}
      disabled={disabled}
      // Focus can still land here after a neighbouring row is deleted or discarded
      focusableWhenDisabled
    >
      <GripVertical className={styles.HandleIcon} aria-hidden="true" />
    </BaseButton>
  );
}

export interface SortableOverlayCardProps {
  label: string;
  /** A note after the name, such as how many items move along */
  note?: string;
}

/** The card that follows the pointer while an item is moved */
export function SortableOverlayCard({ label, note }: SortableOverlayCardProps) {
  return (
    <div className={styles.OverlayCard} data-overlay-card="">
      <GripVertical className={styles.OverlayIcon} aria-hidden="true" />
      <span className={styles.OverlayLabel}>{label}</span>
      {note && <span className={styles.OverlayNote}>{note}</span>}
    </div>
  );
}
