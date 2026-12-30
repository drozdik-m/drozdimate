import { formatNumber } from '@/lib/numbers';
import {
  dropPlaces,
  dropTarget,
  isSameTarget,
  visibleSubtree,
  withoutDragged,
  type DropPlace,
  type DropTarget,
  type SortableTreeGroup,
  type SortableTreeRow,
} from './projectDrop';

/** One move, reported once per drop and only when the place in the tree changed */
export interface SortableTreeMove {
  id: string;
  groupId: string;
  /** `null` for the top level of the group */
  parentId: string | null;
  /** The sibling the item lands after; `null` for the first place */
  afterId: string | null;
}

export interface Point {
  x: number;
  y: number;
}

export type DropGap = { beforeId: string } | { endOfGroupId: string };

export type Direction = 'up' | 'down' | 'left' | 'right';

/** What the parts show; a new object on every change */
export interface TreeDragState {
  /** The dragged item, `undefined` when idle */
  sourceId?: string;
  sourceLabel?: string;
  /** Rows of the dragged subtree, hidden during the drag */
  hiddenIds: ReadonlySet<string>;
  keyboard: boolean;
  /** Where a drop would land; `undefined` over a place that takes nothing */
  target?: DropTarget;
  /** The collapsed group a drop would land in; it is marked, and the rows make no room */
  targetGroupId?: string;
  /** Where the rows make room for the item: before a row, or after the last one of a group */
  gap?: DropGap;
  announcement: string;
}

/** What the controller needs from the component; read when used, so it is always current */
export interface TreeDragInput {
  groups: readonly SortableTreeGroup[];
  maxDepth: number;
  /** Shows the children of a collapsed row, after the drag rested on it */
  onExpand?: (id: string) => void;
}

/** How long a drag rests on a collapsed row before it opens */
export const expandDelay = 600;

const nothingHidden: ReadonlySet<string> = new Set();
const idle = (announcement: string): TreeDragState => ({ hiddenIds: nothingHidden, keyboard: false, announcement });

/**
 * One drag at a time over a tree of up to a thousand rows.
 * It lives outside React state, so a move of the pointer updates the drop area and the rows beside it, not all rows.
 * The rows never change order during a drag; only the caller's new data moves them.
 */
export class TreeDrag {
  /** The elements of the rows and group headings, by id */
  readonly rowElements = new Map<string, HTMLElement>();
  readonly headingElements = new Map<string, HTMLElement>();
  readonly groupElements = new Map<string, HTMLElement>();
  rootElement: HTMLElement | null = null;
  /** As wide as one level */
  indentElement: HTMLElement | null = null;

  private state = idle('');
  private readonly listeners = new Set<() => void>();
  private readonly readInput: () => TreeDragInput;
  private origin?: DropTarget;
  private wantedDepth = 1;
  private start: Point = { x: 0, y: 0 };
  private pointer?: Point;
  private expandTimer?: ReturnType<typeof setTimeout>;
  private expandId?: string;

  constructor(readInput: () => TreeDragInput) {
    this.readInput = readInput;
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getState = () => this.state;

  begin(id: string, keyboard: boolean, point: Point) {
    const { groups } = this.readInput();
    const group = groups.find(({ rows }) => rows.some((row) => row.id === id));
    const row = group?.rows.find((candidate) => candidate.id === id);
    if (!group || !row) {
      return;
    }

    const index = group.rows.indexOf(row);
    this.origin = dropTarget(this.remaining(id), { groupId: group.id, index, minDepth: row.depth, maxDepth: row.depth }, row.depth);
    this.wantedDepth = row.depth;
    this.start = point;
    this.pointer = keyboard ? undefined : point;
    this.set({
      sourceId: id,
      sourceLabel: row.label,
      hiddenIds: new Set(visibleSubtree(group.rows, id)),
      keyboard,
      target: this.origin,
      gap: this.gapOf(id, this.origin),
      announcement: `Picked up ${row.label}. ${this.describe(this.origin)}`,
    });
  }

  movePointer(point: Point) {
    this.pointer = point;
    this.followPointer();
  }

  /** Recalculates after a scroll, a changed layout or new data */
  refresh() {
    if (!this.state.sourceId) {
      return;
    }
    if (this.pointer) {
      this.followPointer();
    } else if (this.state.target) {
      this.show(this.state.target, false);
    }
  }

  /** One key press: up and down go to the next possible place, left and right change the level there */
  step(direction: Direction) {
    const { sourceId, target } = this.state;
    if (!sourceId || !target) {
      return;
    }
    const groups = this.remaining(sourceId);
    const places = this.places(groups, sourceId);
    const current = places.findIndex((place) => place.groupId === target.groupId && place.index === target.index);

    let place = places[current];
    if (direction === 'up' || direction === 'down') {
      place = places[current + (direction === 'down' ? 1 : -1)];
    } else if (place) {
      this.wantedDepth = Math.min(Math.max(target.depth + (direction === 'right' ? 1 : -1), place.minDepth), place.maxDepth);
    }
    if (place) {
      this.show(dropTarget(groups, place, this.wantedDepth));
      this.scrollToTarget();
    }
  }

  /** Ends the drag; the move to make, or `undefined` when nothing changes */
  end(canceled: boolean): SortableTreeMove | undefined {
    const { sourceId, target } = this.state;
    this.stopExpanding();
    if (!sourceId) {
      return undefined;
    }

    const label = this.rowOf(sourceId)?.label ?? '';
    const moved = !canceled && target !== undefined && this.origin !== undefined && !isSameTarget(target, this.origin);
    if (moved) {
      this.set(idle(`${label} dropped. ${this.describe(target)}`));
      return { id: sourceId, groupId: target.groupId, parentId: target.parentId, afterId: target.afterId };
    }
    this.set(idle(`Move cancelled, ${label} stays where it was.`));
    return undefined;
  }

  dispose() {
    this.stopExpanding();
  }

  private followPointer() {
    const { sourceId } = this.state;
    const pointer = this.pointer;
    const root = this.rootElement?.getBoundingClientRect();
    if (!sourceId || !pointer || !root) {
      return;
    }

    const indent = this.indentElement?.getBoundingClientRect().width || 1;
    // A little room around the tree, so the ends are easy to reach; further out a drop changes nothing
    const margin = indent * 2;
    const inside =
      pointer.x >= root.left - margin && pointer.x <= root.right + margin && pointer.y >= root.top - margin && pointer.y <= root.bottom + margin;
    if (!inside) {
      this.stopExpanding();
      this.show(undefined);
      return;
    }

    const groups = this.remaining(sourceId);
    const at = this.placeAt(groups, sourceId, pointer.y);
    this.wantedDepth = (this.origin?.depth ?? 1) + Math.round((pointer.x - this.start.x) / indent);
    this.show(at.place && dropTarget(groups, at.place, this.wantedDepth));
    this.expandLater(at.over?.collapsed ? at.over.id : undefined);
  }

  /** The place nearest to a height on the screen, and the row there */
  private placeAt(groups: readonly SortableTreeGroup[], sourceId: string, y: number): { place?: DropPlace; over?: SortableTreeRow } {
    const top = (element: HTMLElement | undefined) => element?.getBoundingClientRect().top ?? Infinity;
    const group = groups.filter(({ id }) => top(this.groupElements.get(id)) <= y).pop() ?? groups[0];
    if (!group) {
      return {};
    }

    let index = 0;
    let over: SortableTreeRow | undefined;
    for (const row of group.rows) {
      const rect = this.rowElements.get(row.id)?.getBoundingClientRect();
      if (!rect || rect.top > y) {
        break;
      }
      if (y < rect.bottom) {
        over = row;
      }
      if (y >= (rect.top + rect.bottom) / 2) {
        index++;
      }
    }
    const places = this.places(groups, sourceId);
    return { place: places.find((place) => place.groupId === group.id && place.index === index), over };
  }

  private show(target: DropTarget | undefined, announce = true) {
    const { state } = this;
    const { sourceId } = state;
    const groupCollapsed = target && this.groupOf(target.groupId)?.collapsed;
    const changed = target && !(state.target && isSameTarget(target, state.target));
    if (!changed && target?.index === state.target?.index && Boolean(target) === Boolean(state.target)) {
      return;
    }
    this.set({
      ...state,
      target,
      gap: sourceId && target && !groupCollapsed ? this.gapOf(sourceId, target) : undefined,
      targetGroupId: groupCollapsed ? target.groupId : undefined,
      announcement: changed && announce ? this.describe(target) : state.announcement,
    });
  }

  private gapOf(sourceId: string, { groupId, index }: DropTarget): DropGap {
    const rows = this.remaining(sourceId).find(({ id }) => id === groupId)?.rows ?? [];
    return index < rows.length ? { beforeId: rows[index].id } : { endOfGroupId: groupId };
  }

  private scrollToTarget() {
    const { sourceId, target } = this.state;
    if (!sourceId || !target) {
      return;
    }
    const rows = this.remaining(sourceId).find(({ id }) => id === target.groupId)?.rows ?? [];
    const near = rows[target.index - 1] ?? rows[target.index];
    const element = near ? this.rowElements.get(near.id) : this.headingElements.get(target.groupId);
    element?.scrollIntoView({ block: 'nearest' });
  }

  private expandLater(id: string | undefined) {
    if (id === this.expandId) {
      return;
    }
    this.stopExpanding();
    if (id !== undefined) {
      this.expandId = id;
      this.expandTimer = setTimeout(() => this.readInput().onExpand?.(id), expandDelay);
    }
  }

  private stopExpanding() {
    clearTimeout(this.expandTimer);
    this.expandId = undefined;
  }

  private describe({ groupId, parentId, depth, position }: DropTarget): string {
    const group = this.groupOf(groupId)?.label ?? '';
    const parent = parentId === null ? undefined : this.rowOf(parentId)?.label;
    const where = position === undefined ? 'At the end' : `Position ${formatNumber(position)}`;
    const level = this.readInput().maxDepth > 1 ? `, level ${formatNumber(depth)}` : '';
    return `${where}${level}${parent === undefined ? '' : `, under ${parent}`}, in ${group}.`;
  }

  private remaining(sourceId: string): SortableTreeGroup[] {
    return this.readInput().groups.map((group) => withoutDragged(group, sourceId));
  }

  private places(groups: readonly SortableTreeGroup[], sourceId: string): DropPlace[] {
    return dropPlaces(groups, this.rowOf(sourceId)?.height ?? 0, this.readInput().maxDepth);
  }

  private groupOf(id: string) {
    return this.readInput().groups.find((group) => group.id === id);
  }

  private rowOf(id: string): SortableTreeRow | undefined {
    for (const { rows } of this.readInput().groups) {
      const row = rows.find((candidate) => candidate.id === id);
      if (row) {
        return row;
      }
    }
    return undefined;
  }

  private set(state: TreeDragState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
