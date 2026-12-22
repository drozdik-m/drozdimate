import { Accessibility, type defaultPreset } from '@dnd-kit/dom';
import { move } from '@dnd-kit/helpers';
import { DragDropProvider, DragOverlay, type DragEndEvent, type DragOverEvent, type DragStartEvent } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { GripVertical } from 'lucide-react';
import { Button as BaseButton } from '@base-ui/react/button';
import { createContext, use, useId, useMemo, useRef, useState, type Context, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './SortableList.module.scss';

// Every dnd-kit import of the app stays in this folder, so the library can be replaced in one place.

type Id = string;

/** One move, reported once per drop and only when the position changed. Indexes are 0-based */
export interface SortableMove {
  id: Id;
  fromIndex: number;
  toIndex: number;
}

const instructions =
  'To move an item, press Space or Enter on its handle. Use the arrow keys to move it, Space or Enter to drop it, or Escape to cancel.';

interface RootContextValue {
  disabled: boolean;
  labelOf: (id: Id) => string;
  instructionsId: string;
}

interface ItemContextValue {
  handleRef: (element: Element | null) => void;
  disabled: boolean;
  label: string;
}

const RootContext = createContext<RootContextValue | null>(null);
const ItemContext = createContext<ItemContextValue | null>(null);

function useRequiredContext<T>(context: Context<T | null>, part: string): T {
  const value = use(context);
  if (!value) {
    throw new Error(`SortableList.${part} must be inside its SortableList parent.`);
  }
  return value;
}

type Plugins = typeof defaultPreset.plugins;

interface Announcements {
  dragstart: (event: DragStartEvent) => string | undefined;
  dragover: (event: DragOverEvent) => string | undefined;
  dragend: (event: DragEndEvent) => string | undefined;
}

/** English announcements with item names and 1-based positions */
function announcementsFrom(getOrder: () => Id[], getStartOrder: () => Id[], labelOf: (id: Id) => string): Announcements {
  const positionOf = (order: Id[], id: Id) => order.indexOf(id) + 1;

  return {
    dragstart: ({ operation: { source } }) => {
      if (!source) return undefined;
      const id = String(source.id);
      return `Picked up ${labelOf(id)}, position ${positionOf(getOrder(), id)} of ${getOrder().length}.`;
    },
    dragover: ({ operation: { source, target } }) => {
      if (!source || !target || source.id === target.id) return undefined;
      // The item takes the place of the one it is over
      return `${labelOf(String(source.id))} moved to position ${positionOf(getOrder(), String(target.id))} of ${getOrder().length}.`;
    },
    dragend: ({ operation: { source, target }, canceled }) => {
      if (!source) return undefined;
      const id = String(source.id);
      if (canceled || !target) {
        return `Move cancelled, ${labelOf(id)} stays at position ${positionOf(getStartOrder(), id)}.`;
      }
      return `${labelOf(id)} dropped at position ${positionOf(getOrder(), id)} of ${getOrder().length}.`;
    },
  };
}

export interface SortableListRootProps<T extends { id: Id }> {
  items: readonly T[];
  /** Called once per drop, only when the item ended in another position */
  onMove: (move: SortableMove) => void;
  /** The accessible name of the list */
  label: string;
  /** The name of an item in announcements and on its handle, such as an area name */
  getItemLabel: (item: T) => string;
  /** Stops every drag, for example while a change is being stored */
  disabled?: boolean;
  /** Renders one item; wrap it in `SortableList.Item` with the given index */
  children: (item: T, index: number) => ReactNode;
  /** What follows the pointer while an item is moved; a card with the item's name unless set */
  renderOverlay?: (item: T) => ReactNode;
  className?: string;
}

/**
 * A vertical list whose items are reordered by dragging their handles, with the pointer, touch or keyboard.
 * During a drag the order shown is kept here; the caller learns the result through `onMove` and passes the
 * new `items` once it accepts it. Escape or a drop outside the list restores the order.
 * Items are keyed by id, so they never re-mount when they move and keep their own state.
 *
 * The moved item stays in the list as the outline of the drop place, while an overlay follows the pointer.
 * React therefore owns every element of the list; dnd-kit never moves them.
 */
export function SortableListRoot<T extends { id: Id }>({
  items,
  onMove,
  label,
  getItemLabel,
  disabled = false,
  children,
  renderOverlay,
  className,
}: SortableListRootProps<T>) {
  const instructionsId = useId();

  // The order shown while dragging; `null` when idle, so the list follows `items`
  const [dragOrder, setDragOrder] = useState<Id[] | null>(null);
  const startOrder = useRef<Id[]>([]);

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const order = dragOrder ?? items.map((item) => item.id);

  // dnd-kit calls the announcements during its own event dispatch, before React renders: they read the latest values here
  const latest = useRef({ order, byId, getItemLabel });
  latest.current = { order, byId, getItemLabel };

  const [labelOf] = useState(() => (id: Id) => {
    const item = latest.current.byId.get(id);
    return item ? latest.current.getItemLabel(item) : id;
  });

  // Created once: a new value on every render would make the manager register its plugins again
  const [plugins] = useState(() => (defaults: Plugins): Plugins => [
    ...defaults.filter((plugin) => plugin !== Accessibility),
    Accessibility.configure({
      screenReaderInstructions: { draggable: instructions },
      announcements: announcementsFrom(
        () => latest.current.order,
        () => startOrder.current,
        labelOf,
      ),
    }),
  ]);

  const handleDragStart = () => {
    startOrder.current = order;
    setDragOrder(order);
  };

  const handleDragOver = (event: DragOverEvent) => {
    // The order lives in React state, so dnd-kit must not move the elements itself
    event.preventDefault();
    setDragOrder((current) => (current ? move(current, event) : current));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { source, target } = event.operation;
    const finalOrder = latest.current.order;
    setDragOrder(null);

    if (event.canceled || !source || !target) {
      return;
    }

    const id = String(source.id);
    const fromIndex = startOrder.current.indexOf(id);
    const toIndex = finalOrder.indexOf(id);
    if (fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
      onMove({ id, fromIndex, toIndex });
    }
  };

  const rootContext = useMemo<RootContextValue>(() => ({ disabled, labelOf, instructionsId }), [disabled, labelOf, instructionsId]);

  return (
    <RootContext value={rootContext}>
      <DragDropProvider plugins={plugins} onDragStart={handleDragStart} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
        <ul aria-label={label} className={cx(styles.Root, className)}>
          {order.map((id, index) => {
            const item = byId.get(id);
            return item ? children(item, index) : null;
          })}
        </ul>
        <DragOverlay className={styles.Overlay}>
          {(source) => {
            const item = byId.get(String(source.id));
            if (!item) return null;
            return renderOverlay ? (
              renderOverlay(item)
            ) : (
              <div className={styles.OverlayCard}>
                <GripVertical className={styles.OverlayIcon} aria-hidden="true" />
                <span className={styles.OverlayLabel}>{getItemLabel(item)}</span>
              </div>
            );
          }}
        </DragOverlay>
      </DragDropProvider>
      <p id={instructionsId} className={styles.SrOnly}>
        {instructions}
      </p>
    </RootContext>
  );
}

export interface SortableListItemProps {
  id: Id;
  /** The position the list gave this item */
  index: number;
  /** The item cannot be moved and nothing can be dropped on it; its handle stays focusable */
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

/** One list item. Put a `SortableList.Handle` inside it */
export function SortableListItem({ id, index, disabled = false, children, className }: SortableListItemProps) {
  const root = useRequiredContext(RootContext, 'Item');
  const itemDisabled = root.disabled || disabled;
  const { ref, handleRef, isDragSource } = useSortable({ id, index, disabled: itemDisabled });
  const label = root.labelOf(id);

  const itemContext = useMemo<ItemContextValue>(() => ({ handleRef, disabled: itemDisabled, label }), [handleRef, itemDisabled, label]);

  return (
    <ItemContext value={itemContext}>
      <li ref={ref} className={cx(styles.Item, className)} data-drag-source={isDragSource || undefined}>
        {children}
      </li>
    </ItemContext>
  );
}

export interface SortableListHandleProps {
  className?: string;
}

/**
 * The grip that moves its item: a quiet grip, not a pressable button, that tints on hover.
 * It is the only part that captures touch, so swiping anywhere else still scrolls the page.
 */
export function SortableListHandle({ className }: SortableListHandleProps) {
  const root = useRequiredContext(RootContext, 'Handle');
  const item = useRequiredContext(ItemContext, 'Handle');

  return (
    <BaseButton
      ref={item.handleRef}
      aria-label={`Move ${item.label}`}
      className={cx(styles.Handle, className)}
      aria-describedby={root.instructionsId}
      disabled={item.disabled}
      // Focus can still land here after a neighbouring row is deleted or discarded
      focusableWhenDisabled
    >
      <GripVertical className={styles.HandleIcon} aria-hidden="true" />
    </BaseButton>
  );
}
