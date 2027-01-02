import { Accessibility, type defaultPreset } from '@dnd-kit/dom';
import { DragDropProvider, DragOverlay, useDraggable, type DragEndEvent, type DragMoveEvent, type DragStartEvent } from '@dnd-kit/react';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type Context,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { SortableHandleButton, SortableOverlayCard } from '@/components/ui/sortable/SortableParts';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import type { SortableTreeGroup } from './projectDrop';
import styles from './SortableTree.module.scss';
import { TreeDrag, type SortableTreeMove, type TreeDragState } from './treeDrag';

// dnd-kit is imported only here and in SortableList, so the library can be replaced in one place.

const instructionsFor = (hasLevels: boolean) =>
  `To move an item, press Space or Enter on its handle. Use the up and down arrow keys to change its place, ${hasLevels ? 'left and right to change its level, ' : ''}Space or Enter to drop it, or Escape to cancel.`;

/** What screen readers hear: lists of items, or tables whose rows have cells in named columns */
export type SortableTreeSemantics = 'list' | 'table';

interface RootContextValue {
  drag: TreeDrag;
  semantics: SortableTreeSemantics;
  /** Off in a flat list, which then mentions no levels */
  hasLevels: boolean;
  disabled: boolean;
  instructionsId: string;
}

interface ItemContextValue {
  id: string;
  label: string;
  handleRef: (element: Element | null) => void;
  disabled: boolean;
}

const RootContext = createContext<RootContextValue | null>(null);
const ItemContext = createContext<ItemContextValue | null>(null);

function useRequiredContext<T>(context: Context<T | null>, part: string): T {
  const value = use(context);
  if (!value) {
    throw new Error(`SortableTree.${part} must be inside its SortableTree parent.`);
  }
  return value;
}

/** Re-renders only when the selected part of the drag changes */
function useDragState<T>(drag: TreeDrag, select: (state: TreeDragState) => T): T {
  return useSyncExternalStore(drag.subscribe, () => select(drag.getState()));
}

type Plugins = typeof defaultPreset.plugins;

// The tree announces moves and labels its handles itself. The plugin would also walk every handle each time one mounts
const withoutAccessibility = (defaults: Plugins): Plugins => defaults.filter((plugin) => plugin !== Accessibility);

export interface SortableTreeRootProps {
  /** The groups with their visible rows, in display order. The rendered `Group` and `Item` parts must match them */
  groups: readonly SortableTreeGroup[];
  /** The deepest level an item may have. With 1 the groups are flat lists, and nothing mentions levels */
  maxDepth: number;
  /** Called once per drop, only when the item ended in another place of the tree */
  onMove: (move: SortableTreeMove) => void;
  /** A drag rested on a collapsed row: show its children */
  onExpand?: (id: string) => void;
  /** Tells when a drag starts and ends, so new data can wait for the end */
  onDraggingChange?: (dragging: boolean) => void;
  /** Stops every drag */
  disabled?: boolean;
  /**
   * `table` when the rows have columns. The caller then gives the parts of each row their roles:
   * one `row` with a `rowheader` and `cell`s, and a `FullRow` for everything below it
   */
  semantics?: SortableTreeSemantics;
  children: ReactNode;
  className?: string;
}

/**
 * A tree shown as flat, indented rows in groups. Dragging a handle moves an item with its subtree, by pointer, touch or keyboard:
 * up and down choose the place, sideways the level among those possible there.
 * The rows make room where the item would land, as a dashed area at its level; their order changes only when the caller passes new `groups`.
 *
 * Set `--sortable-tree-indent` (one level) and `--sortable-tree-start` (where level 1 begins) to match the rows,
 * and `--sortable-tree-heading-size` (the height of the column headings) when the rows have columns.
 * `--sortable-tree-heading-position: static` lets the column headings scroll away when something else stays at the top.
 */
export function SortableTreeRoot({
  groups,
  maxDepth,
  onMove,
  onExpand,
  onDraggingChange,
  disabled = false,
  semantics = 'list',
  children,
  className,
}: SortableTreeRootProps) {
  const instructionsId = useId();
  const hasLevels = maxDepth > 1;

  // dnd-kit and the drag read the latest values during their own events, before React renders
  const latest = useRef({ groups, maxDepth, onExpand });
  latest.current = { groups, maxDepth, onExpand };
  const [drag] = useState(() => new TreeDrag(() => latest.current));

  useEffect(() => () => drag.dispose(), [drag]);

  // New rows, such as an expanded branch, move the places
  useLayoutEffect(() => drag.refresh(), [drag, groups]);

  const handleDragStart = ({ operation }: DragStartEvent) => {
    if (operation.source) {
      onDraggingChange?.(true);
      drag.begin(String(operation.source.id), operation.activatorEvent instanceof KeyboardEvent, operation.position.initial);
    }
  };

  const handleDragMove = (event: DragMoveEvent) => {
    if (event.to) {
      drag.movePointer(event.to);
    } else if (event.by) {
      // A key press. It steps through the possible places, so the pixels the sensor suggests are not used
      event.preventDefault();
      const { x, y } = event.by;
      drag.step(y < 0 ? 'up' : y > 0 ? 'down' : x < 0 ? 'left' : 'right');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const move = drag.end(event.canceled);
    onDraggingChange?.(false);
    if (move) {
      onMove(move);
    }
  };

  const setRoot = useCallback(
    (element: HTMLElement | null) => {
      drag.rootElement = element;
    },
    [drag],
  );

  const rootContext = useMemo<RootContextValue>(
    () => ({ drag, semantics, hasLevels, disabled, instructionsId }),
    [drag, semantics, hasLevels, disabled, instructionsId],
  );

  return (
    <RootContext value={rootContext}>
      <DragDropProvider plugins={withoutAccessibility} onDragStart={handleDragStart} onDragMove={handleDragMove} onDragEnd={handleDragEnd}>
        <div ref={setRoot} className={cx(styles.Root, className)}>
          {children}
          <Measure drag={drag} />
          <div className={styles.OverlayHost}>
            <Overlay drag={drag} groups={groups} />
          </div>
        </div>
      </DragDropProvider>
      <p id={instructionsId} className={styles.SrOnly}>
        {instructionsFor(hasLevels)}
      </p>
      <Announcer drag={drag} />
    </RootContext>
  );
}

/** The width of one level, and a new look at the place whenever the rows move under a resting pointer */
function Measure({ drag }: { drag: TreeDrag }) {
  const dragging = useDragState(drag, (state) => state.sourceId !== undefined);

  const setIndent = useCallback(
    (element: HTMLElement | null) => {
      drag.indentElement = element;
    },
    [drag],
  );

  // Hiding the dragged subtree moves the rows, and scrolling moves them under a resting pointer
  useLayoutEffect(() => {
    if (!dragging) {
      return undefined;
    }
    const refresh = () => drag.refresh();
    refresh();
    document.addEventListener('scroll', refresh, { capture: true, passive: true });
    window.addEventListener('resize', refresh);
    return () => {
      document.removeEventListener('scroll', refresh, { capture: true });
      window.removeEventListener('resize', refresh);
    };
  }, [drag, dragging]);

  return <span ref={setIndent} className={styles.Indent} aria-hidden="true" />;
}

/** The place where the item would land, starting at its level. The announcements say the same, so it is hidden from screen readers */
function DropArea() {
  const { drag, semantics, hasLevels } = useRequiredContext(RootContext, 'Group');
  const depth = useDragState(drag, (state) => state.target?.depth) ?? 1;
  const label = useDragState(drag, (state) => state.sourceLabel);
  const keyboard = useDragState(drag, (state) => state.keyboard);

  const Row = semantics === 'table' ? 'div' : 'li';

  return (
    <Row
      aria-hidden="true"
      className={styles.DropArea}
      data-drop-area=""
      data-depth={depth}
      data-keyboard={keyboard || undefined}
      style={{ '--sortable-tree-depth': depth } as CSSProperties}
    >
      {hasLevels && <span className={styles.DropLevel}>Level {formatNumber(depth)}</span>}
      <span className={styles.DropLabel}>{label}</span>
    </Row>
  );
}

/** Follows the pointer, beside the drop area; with the keyboard that area alone shows the place */
function Overlay({ drag, groups }: { drag: TreeDrag; groups: readonly SortableTreeGroup[] }) {
  const keyboard = useDragState(drag, (state) => state.keyboard);
  const hiddenCount = useDragState(drag, (state) => state.hiddenIds.size);

  return (
    <DragOverlay className={styles.Overlay} dropAnimation={null}>
      {(source) => {
        const row = groups.flatMap(({ rows }) => rows).find(({ id }) => id === String(source.id));
        if (!row || keyboard) return null;
        return (
          <div className={styles.OverlayOffset} style={{ '--sortable-tree-depth': row.depth } as CSSProperties}>
            <SortableOverlayCard label={row.label} note={hiddenCount > 0 ? `+${formatNumber(hiddenCount)}` : undefined} />
          </div>
        );
      }}
    </DragOverlay>
  );
}

function Announcer({ drag }: { drag: TreeDrag }) {
  const announcement = useDragState(drag, (state) => state.announcement);
  return (
    <div className={styles.SrOnly} aria-live="assertive" aria-atomic="true" data-sortable-tree-announcement="">
      {announcement}
    </div>
  );
}

export interface SortableTreeGroupProps {
  id: string;
  /** The accessible name of the list of rows */
  label: string;
  /** Shown above the rows, and marked while a drop would land in the collapsed group */
  heading: ReactNode;
  /** In a table: the `row` with the names of the columns. It stays in view while the rows of its group are scrolled */
  columnHeadings?: ReactNode;
  /** Below the rows, such as an input for a new item */
  footer?: ReactNode;
  /** The `Item` parts; leave them out while the group is collapsed or empty */
  children?: ReactNode;
  className?: string;
}

/** One group of rows with its heading */
export function SortableTreeGroupPart({ id, label, heading, columnHeadings, footer, children, className }: SortableTreeGroupProps) {
  const { drag, semantics } = useRequiredContext(RootContext, 'Group');
  const isTarget = useDragState(drag, (state) => state.targetGroupId === id);
  const endsWithGap = useDragState(drag, (state) => state.gap !== undefined && 'endOfGroupId' in state.gap && state.gap.endOfGroupId === id);

  const setGroup = useCallback((element: HTMLElement | null) => register(drag.groupElements, id, element), [drag, id]);
  const setHeading = useCallback((element: HTMLElement | null) => register(drag.headingElements, id, element), [drag, id]);

  return (
    <div ref={setGroup} className={cx(styles.Group, className)}>
      <div ref={setHeading} className={styles.Heading} data-drop-target={isTarget || undefined}>
        {heading}
      </div>
      {(children || endsWithGap) &&
        (semantics === 'table' ? (
          <div role="table" aria-label={label} className={columnHeadings ? styles.withColumns : undefined}>
            {/* Nothing to name in an empty group, which shows only where the item would land */}
            {children && columnHeadings && (
              <div role="rowgroup" className={styles.ColumnHeadings}>
                {columnHeadings}
              </div>
            )}
            {children}
            {endsWithGap && <DropArea />}
          </div>
        ) : (
          <ul aria-label={label} className={styles.List}>
            {children}
            {endsWithGap && <DropArea />}
          </ul>
        ))}
      {footer}
    </div>
  );
}

export interface SortableTreeItemProps {
  id: string;
  /** The name of the item, for its handle */
  label: string;
  /** The item cannot be moved; its handle stays focusable */
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

/** One row. Put a `SortableTree.Handle` inside it */
export function SortableTreeItem({ id, label, disabled = false, children, className }: SortableTreeItemProps) {
  const root = useRequiredContext(RootContext, 'Item');
  const { drag, semantics } = root;
  const itemDisabled = root.disabled || disabled;
  const { ref, handleRef } = useDraggable({ id, disabled: itemDisabled });
  const isSource = useDragState(drag, (state) => state.sourceId === id);
  // Out of the way while the drop area stands for the item; otherwise it stays, dashed
  const isAway = useDragState(drag, (state) => state.sourceId === id && state.gap !== undefined);
  const isHidden = useDragState(drag, (state) => state.hiddenIds.has(id));
  const followsGap = useDragState(drag, (state) => state.gap !== undefined && 'beforeId' in state.gap && state.gap.beforeId === id);

  const setItem = useCallback(
    (element: HTMLElement | null) => {
      ref(element);
      register(drag.rowElements, id, element);
    },
    [drag, id, ref],
  );

  const itemContext = useMemo<ItemContextValue>(
    () => ({ id, label, handleRef, disabled: itemDisabled }),
    [id, label, handleRef, itemDisabled],
  );

  const Row = semantics === 'table' ? 'div' : 'li';

  return (
    <ItemContext value={itemContext}>
      {followsGap && <DropArea />}
      <Row
        ref={setItem}
        role={semantics === 'table' ? 'rowgroup' : undefined}
        className={cx(styles.Item, className)}
        data-drag-source={isSource ? (isAway ? 'away' : 'in-place') : undefined}
        hidden={isHidden}
      >
        {children}
      </Row>
    </ItemContext>
  );
}

export interface SortableTreeFullRowProps extends ComponentProps<'div'> {
  /** How many columns the table has */
  columns: number;
}

/** In a table: one cell across all columns, for what belongs to no column, such as an open text or a message */
export function SortableTreeFullRow({ columns, children, ...props }: SortableTreeFullRowProps) {
  return (
    <div {...props} role="row">
      <div role="cell" aria-colspan={columns}>
        {children}
      </div>
    </div>
  );
}

export interface SortableTreeHandleProps {
  className?: string;
}

/** The grip that moves its item, and the only part that captures touch */
export function SortableTreeHandle({ className }: SortableTreeHandleProps) {
  const { drag, instructionsId } = useRequiredContext(RootContext, 'Handle');
  const { id, label, handleRef, disabled } = useRequiredContext(ItemContext, 'Handle');
  const pressed = useDragState(drag, (state) => state.sourceId === id);

  return (
    <SortableHandleButton
      handleRef={handleRef}
      label={label}
      instructionsId={instructionsId}
      disabled={disabled}
      pressed={pressed}
      className={className}
    />
  );
}

function register(elements: Map<string, HTMLElement>, id: string, element: HTMLElement | null) {
  if (element) {
    elements.set(id, element);
  } else {
    elements.delete(id);
  }
}
