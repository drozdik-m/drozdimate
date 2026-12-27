import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { SortableTree, type SortableTreeGroup, type SortableTreeMove, type SortableTreeRow } from './SortableTree';
import styles from './SortableTree.stories.module.scss';

/** An item of the demo tree with its children */
interface Node {
  name: string;
  children?: Node[];
  locked?: boolean;
}

interface Area {
  name: string;
  nodes: Node[];
}

const shop: Area[] = [
  {
    name: 'Analysis',
    nodes: [{ name: 'Interviews' }, { name: 'Login', children: [{ name: 'Form', children: [{ name: 'Fields' }] }, { name: 'Reset' }] }, { name: 'Report' }],
  },
  { name: 'Design', nodes: [{ name: 'Sketches' }] },
  { name: 'Delivery', nodes: [] },
];

const heightOf = (node: Node): number => (node.children?.length ? 1 + Math.max(...node.children.map(heightOf)) : 0);

function toRows(nodes: Node[], collapsed: ReadonlySet<string>, depth = 1): SortableTreeRow[] {
  return nodes.flatMap((node) => {
    const children = node.children ?? [];
    const isCollapsed = collapsed.has(node.name);
    const row: SortableTreeRow = {
      id: node.name,
      label: node.name,
      depth,
      hasChildren: children.length > 0,
      collapsed: isCollapsed,
      lastChildId: children[children.length - 1]?.name ?? null,
      height: heightOf(node),
      disabled: node.locked,
    };
    return [row, ...(isCollapsed ? [] : toRows(children, collapsed, depth + 1))];
  });
}

/** Takes a node out of a list or any list below it */
function take(nodes: Node[], name: string): { rest: Node[]; taken?: Node } {
  let taken: Node | undefined;
  const rest = nodes.flatMap((node) => {
    if (node.name === name) {
      taken = node;
      return [];
    }
    const inner = take(node.children ?? [], name);
    taken ??= inner.taken;
    return [inner.taken ? { ...node, children: inner.rest } : node];
  });
  return { rest, taken };
}

function insert(nodes: Node[], taken: Node, parent: string | null, after: string | null): Node[] {
  if (parent === null) {
    const at = after === null ? 0 : nodes.findIndex((node) => node.name === after) + 1;
    return [...nodes.slice(0, at), taken, ...nodes.slice(at)];
  }
  return nodes.map((node) =>
    node.name === parent
      ? { ...node, children: insert(node.children ?? [], taken, null, after) }
      : { ...node, children: node.children && insert(node.children, taken, parent, after) },
  );
}

function applyMove(areas: Area[], { id, groupId, parentId, afterId }: SortableTreeMove): Area[] {
  let taken: Node | undefined;
  const without = areas.map((area) => {
    const result = take(area.nodes, id);
    taken ??= result.taken;
    return { ...area, nodes: result.rest };
  });
  const moved = taken;
  return moved ? without.map((area) => (area.name === groupId ? { ...area, nodes: insert(area.nodes, moved, parentId, afterId) } : area)) : areas;
}

interface DemoProps {
  areas: Area[];
  onMove: (move: SortableTreeMove) => void;
  maxDepth?: number;
  collapsed?: string[];
  disabled?: boolean;
  scroll?: boolean;
  /** Two number columns, exposed as a table */
  table?: boolean;
}

const columnHeadings = (
  <div role="row" className={styles.Row}>
    <span role="columnheader" className={styles.Name}>
      Name
    </span>
    <span role="columnheader" className={styles.Number}>
      Letters
    </span>
    <span role="columnheader" className={styles.Number}>
      Level
    </span>
  </div>
);

// The stories own the tree and accept every move, as the page does with its optimistic update
function Demo({ areas: initial, onMove, maxDepth = 8, collapsed: initiallyCollapsed = [], disabled, scroll, table = false }: DemoProps) {
  const [areas, setAreas] = useState(initial);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set(initiallyCollapsed));
  const expand = (id: string | null) => setCollapsed((current) => new Set([...current].filter((name) => name !== id)));

  const groups: SortableTreeGroup[] = areas.map(({ name, nodes }) => ({
    id: name,
    label: name,
    collapsed: collapsed.has(name),
    lastChildId: nodes[nodes.length - 1]?.name ?? null,
    rows: collapsed.has(name) ? [] : toRows(nodes, collapsed),
  }));

  return (
    <div className={scroll ? styles.Scroll : undefined}>
      <SortableTree.Root
        className={styles.Tree}
        groups={groups}
        maxDepth={maxDepth}
        disabled={disabled}
        semantics={table ? 'table' : 'list'}
        onExpand={expand}
        onMove={(move) => {
          onMove(move);
          setAreas((current) => applyMove(current, move));
          expand(move.parentId);
          expand(move.groupId);
        }}
      >
        {groups.map((group) => (
          <SortableTree.Group
            key={group.id}
            id={group.id}
            label={`Items of ${group.label}`}
            heading={<h3 className={styles.Heading}>{group.collapsed ? `${group.label} (collapsed)` : group.label}</h3>}
            columnHeadings={table && columnHeadings}
          >
            {group.rows.length > 0 &&
              group.rows.map((row) => (
                <SortableTree.Item key={row.id} id={row.id} label={row.label} disabled={row.disabled}>
                  <div className={styles.Row} role={table ? 'row' : undefined}>
                    <div className={styles.NameCell} role={table ? 'rowheader' : undefined}>
                      <SortableTree.Handle />
                      <span className={styles.Name} style={{ '--depth': row.depth } as CSSProperties}>
                        {row.label}
                        {row.collapsed && <span className={styles.Muted}> (collapsed)</span>}
                      </span>
                    </div>
                    {table && (
                      <>
                        <span role="cell" className={styles.Number}>
                          {row.label.length}
                        </span>
                        <span role="cell" className={styles.Number}>
                          {row.depth}
                        </span>
                      </>
                    )}
                  </div>
                  {table && row.label === 'Reset' && <SortableTree.FullRow columns={3}>A message about this item.</SortableTree.FullRow>}
                </SortableTree.Item>
              ))}
          </SortableTree.Group>
        ))}
      </SortableTree.Root>
    </div>
  );
}

const meta = {
  title: 'Components/SortableTree',
  component: Demo,
  args: { areas: shop, onMove: fn() },
  decorators: [
    (Story) => (
      <div className={styles.Frame}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;
type PlayContext = Parameters<NonNullable<Story['play']>>[0];
type User = PlayContext['userEvent'];

const announcement = (canvasElement: HTMLElement) => canvasElement.querySelector('[data-sortable-tree-announcement]')?.textContent ?? '';
const announced = (canvasElement: HTMLElement, text: string) => waitFor(() => expect(announcement(canvasElement)).toBe(text));

/** The visible rows with their levels, such as "2 Form" */
const rows = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll<HTMLElement>('span[style*="--depth"]'))
    .filter((name) => !name.closest('[hidden]'))
    .map((name) => `${name.style.getPropertyValue('--depth')} ${name.textContent}`);

const dropArea = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>('[data-drop-area]');

async function pickUp({ canvas, userEvent }: PlayContext, name: string) {
  canvas.getByRole('button', { name: `Move ${name}` }).focus();
  await userEvent.keyboard(' ');
}

const middleOf = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/** Presses the handle and moves far enough for the drag to start */
async function lift(userEvent: User, handle: HTMLElement) {
  const { x, y } = middleOf(handle);
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: handle, coords: { clientX: x, clientY: y } },
    { coords: { clientX: x, clientY: y + 8 } },
  ]);
  return { x, y };
}

export const Idle: Story = {};

export const KeyboardOverPlacesAndLevels: Story = {
  play: async (context) => {
    const { args, canvas, canvasElement, userEvent } = context;
    await pickUp(context, 'Report');
    await announced(canvasElement, 'Picked up Report. Position 3, level 1, in Analysis.');

    // One level in, then up over the last child, then one more level in
    await userEvent.keyboard('{ArrowRight}');
    await announced(canvasElement, 'Position 3, level 2, under Login, in Analysis.');
    await userEvent.keyboard('{ArrowUp}');
    await announced(canvasElement, 'Position 2, level 2, under Login, in Analysis.');
    await userEvent.keyboard('{ArrowRight}');
    await announced(canvasElement, 'Position 2, level 3, under Form, in Analysis.');
    await expect(dropArea(canvasElement)).toHaveAttribute('data-depth', '3');

    await userEvent.keyboard(' ');
    await announced(canvasElement, 'Report dropped. Position 2, level 3, under Form, in Analysis.');
    await expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Report', groupId: 'Analysis', parentId: 'Form', afterId: 'Fields' });
    await waitFor(() => expect(rows(canvasElement)).toEqual(['1 Interviews', '1 Login', '2 Form', '3 Fields', '3 Report', '2 Reset', '1 Sketches']));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Move Report' })).toHaveFocus());
  },
};

export const KeyboardIntoAnotherGroup: Story = {
  play: async (context) => {
    const { args, canvasElement, userEvent } = context;
    await pickUp(context, 'Report');
    await userEvent.keyboard('{ArrowDown}');
    await announced(canvasElement, 'Position 1, level 1, in Design.');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await announced(canvasElement, 'Position 1, level 1, in Delivery.');
    await userEvent.keyboard('{Enter}');

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Report', groupId: 'Delivery', parentId: null, afterId: null }),
    );
  },
};

export const KeyboardIntoCollapsed: Story = {
  args: { collapsed: ['Login', 'Design'] },
  play: async (context) => {
    const { args, canvasElement, userEvent } = context;
    await pickUp(context, 'Report');
    // A collapsed branch is one step; one level in is the end of its children
    await userEvent.keyboard('{ArrowRight}');
    await announced(canvasElement, 'At the end, level 2, under Login, in Analysis.');
    // So is a collapsed group
    await userEvent.keyboard('{ArrowDown}');
    await announced(canvasElement, 'At the end, level 1, in Design.');
    await userEvent.keyboard('{ArrowUp}{Enter}');

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Report', groupId: 'Analysis', parentId: 'Login', afterId: 'Reset' }),
    );
    await waitFor(() => expect(rows(canvasElement)).toEqual(['1 Interviews', '1 Login', '2 Form', '3 Fields', '2 Reset', '2 Report']));
  },
};

export const EscapeCancels: Story = {
  play: async (context) => {
    const { args, canvasElement, userEvent } = context;
    const before = rows(canvasElement);
    await pickUp(context, 'Report');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{Escape}');

    await announced(canvasElement, 'Move cancelled, Report stays where it was.');
    await expect(rows(canvasElement)).toEqual(before);
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

export const PointerWithLevelPreview: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Interviews' });
    const { x } = await lift(userEvent, handle);
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());

    // Over the lower half of "Reset", three levels to the right: only level 3 is possible at most
    const reset = canvas.getByRole('button', { name: 'Move Reset' }).getBoundingClientRect();
    await userEvent.pointer({ coords: { clientX: x + 100, clientY: reset.bottom - 4 } });
    await waitFor(() => expect(dropArea(canvasElement)).toHaveAttribute('data-depth', '3'));
    await userEvent.pointer({ coords: { clientX: x + 24, clientY: reset.bottom - 4 } });
    await waitFor(() => expect(dropArea(canvasElement)).toHaveAttribute('data-depth', '2'));
    // The card that follows the pointer never covers the level
    const level = within(dropArea(canvasElement) as HTMLElement).getByText('Level 2').getBoundingClientRect();
    const card = canvas.getAllByText('Interviews').map((element) => element.closest('[data-overlay-card]')).find(Boolean)?.getBoundingClientRect();
    await expect(card && (card.left >= level.right || card.top >= level.bottom)).toBe(true);
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Interviews', groupId: 'Analysis', parentId: 'Login', afterId: 'Reset' }),
    );
  },
};

export const PointerBranchTakesItsSubtree: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Login' });
    const { x } = await lift(userEvent, handle);
    // The subtree folds away, so it is never a target
    await waitFor(() => expect(rows(canvasElement)).toEqual(['1 Interviews', '1 Login', '1 Report', '1 Sketches']));

    const sketches = canvas.getByRole('button', { name: 'Move Sketches' }).getBoundingClientRect();
    await userEvent.pointer({ coords: { clientX: x, clientY: sketches.bottom - 4 } });
    await announced(canvasElement, 'Position 2, level 1, in Design.');
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Login', groupId: 'Design', parentId: null, afterId: 'Sketches' }),
    );
    await waitFor(() => expect(rows(canvasElement)).toEqual(['1 Interviews', '1 Report', '1 Sketches', '1 Login', '2 Form', '3 Fields', '2 Reset']));
  },
};

export const RestingExpandsCollapsedBranch: Story = {
  args: { collapsed: ['Login'] },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Report' }));
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());
    const { y } = middleOf(canvas.getByRole('button', { name: 'Move Login' }));
    await userEvent.pointer({ coords: { clientX: x, clientY: y } });

    await waitFor(() => expect(rows(canvasElement)).toContain('2 Form'), { timeout: 2000 });
    await userEvent.keyboard('{Escape}');
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

export const DropOutsideChangesNothing: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Report' }));
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());
    const bottom = canvasElement.getBoundingClientRect().bottom;
    await userEvent.pointer({ coords: { clientX: x, clientY: bottom + 400 } });
    await waitFor(() => expect(dropArea(canvasElement)).toBeNull());
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await announced(canvasElement, 'Move cancelled, Report stays where it was.');
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

/** "Login" has two levels below it, so with three levels in total it stays on level 1 */
export const MaximumDepth: Story = {
  args: { maxDepth: 3 },
  play: async (context) => {
    const { canvasElement, userEvent } = context;
    await pickUp(context, 'Login');
    await userEvent.keyboard('{ArrowRight}');
    await expect(dropArea(canvasElement)).toHaveAttribute('data-depth', '1');
    await userEvent.keyboard('{Escape}');
  },
};

export const DisabledItem: Story = {
  args: { areas: [{ name: 'Analysis', nodes: [{ name: 'Interviews' }, { name: 'Not stored yet', locked: true }] }] },
  play: async (context) => {
    const { args, canvas, canvasElement, userEvent } = context;
    const handle = canvas.getByRole('button', { name: 'Move Not stored yet' });
    await expect(handle).toHaveAttribute('aria-disabled', 'true');
    await pickUp(context, 'Not stored yet');
    await expect(handle).toHaveFocus();
    await userEvent.keyboard('{ArrowUp} ');

    await expect(dropArea(canvasElement)).toBeNull();
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

export const WholeTreeDisabled: Story = { args: { disabled: true } };

export const EmptyGroup: Story = {
  args: { areas: [{ name: 'Analysis', nodes: [{ name: 'Interviews' }] }, { name: 'Delivery', nodes: [] }] },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Interviews' }));
    const { y } = middleOf(canvas.getByRole('heading', { name: 'Delivery' }));
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());
    await userEvent.pointer({ coords: { clientX: x, clientY: y } });
    await announced(canvasElement, 'Position 1, level 1, in Delivery.');
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Interviews', groupId: 'Delivery', parentId: null, afterId: null }),
    );
  },
};

/** Drag near an edge of the box: it scrolls, and the drop area keeps up */
export const ScrollingNearTheEdge: Story = {
  args: { scroll: true, areas: [{ name: 'Analysis', nodes: Array.from({ length: 30 }, (_, index) => ({ name: `Item ${index + 1}` })) }] },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const box = canvasElement.querySelector<HTMLElement>(`.${styles.Scroll}`);
    if (!box) throw new Error('The scroll box is missing');
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Item 2' }));
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());
    await userEvent.pointer({ coords: { clientX: x, clientY: box.getBoundingClientRect().bottom - 4 } });

    await waitFor(() => expect(box.scrollTop).toBeGreaterThan(0));
    await userEvent.keyboard('{Escape}');
  },
};

/** The drop area has no animation, and a dropped item is simply in its new place */
export const ReducedMotion: Story = {
  parameters: {
    docs: { description: { story: 'Nothing here moves by itself, so "reduce motion" in the system settings changes nothing.' } },
  },
};

export const TouchOnlyFromTheHandle: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    // Only the handles capture touch; anywhere else a swipe scrolls the page
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Move Login' })).touchAction).toBe('none');
    const row = canvasElement.querySelector('li');
    await expect(row && getComputedStyle(row).touchAction).toBe('auto');
  },
};

/** Rows with columns are a table for screen readers, which then name the column of each number */
export const Table: Story = {
  args: { table: true },
  play: async ({ canvas }) => {
    const table = canvas.getByRole('table', { name: 'Items of Analysis' });
    await expect(within(table).getAllByRole('columnheader').map((heading) => heading.textContent)).toEqual(['Name', 'Letters', 'Level']);
    const row = within(table).getByRole('row', { name: /Form/ });
    await expect(within(row).getByRole('rowheader')).toHaveTextContent('Form');
    await expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['4', '2']);
    await expect(within(table).getByRole('cell', { name: 'A message about this item.' })).toHaveAttribute('aria-colspan', '3');
    // An empty group has no columns to name
    await expect(canvas.queryByRole('table', { name: 'Items of Delivery' })).not.toBeInTheDocument();
  },
};

const twoLongGroups = ['Analysis', 'Design'].map((name) => ({
  name,
  nodes: Array.from({ length: 30 }, (_, index) => ({ name: `${name} ${index + 1}` })),
}));

const scrollBox = (canvasElement: HTMLElement) => {
  const box = canvasElement.querySelector<HTMLElement>(`.${styles.Scroll}`);
  if (!box) throw new Error('The scroll box is missing');
  return box;
};

/** The names of the columns stay while their group is scrolled, and leave with its last row. A focused row is never behind them */
export const TableHeadingsStayVisible: Story = {
  args: { table: true, scroll: true, areas: twoLongGroups },
  play: async ({ canvas, canvasElement }) => {
    const box = scrollBox(canvasElement);
    const top = () => box.getBoundingClientRect().top;
    const headingsOf = (group: string) =>
      within(canvas.getByRole('table', { name: `Items of ${group}` })).getAllByRole('rowgroup')[0].getBoundingClientRect();

    box.scrollTop = 400;
    await waitFor(() => expect(Math.abs(headingsOf('Analysis').top - top())).toBeLessThan(1));

    // Focus moves up to a row above the visible part, as with Shift and Tab
    const handle = canvas.getByRole('button', { name: 'Move Analysis 5' });
    handle.focus();
    await waitFor(() => expect(handle.getBoundingClientRect().bottom).toBeLessThan(box.getBoundingClientRect().bottom));
    await expect(handle.getBoundingClientRect().top).toBeGreaterThanOrEqual(headingsOf('Analysis').bottom);

    box.scrollTop = box.scrollHeight;
    await waitFor(() => expect(Math.abs(headingsOf('Design').top - top())).toBeLessThan(1));
    await expect(headingsOf('Analysis').bottom).toBeLessThanOrEqual(top());
  },
};

/** The drop area takes the place of a row in the table too, also under headings that stay */
export const DraggingInATable: Story = {
  args: { table: true, scroll: true, areas: twoLongGroups },
  play: async (context) => {
    const { args, canvas, canvasElement, userEvent } = context;
    const box = scrollBox(canvasElement);
    box.scrollTop = 400;
    const visible = Array.from({ length: 30 }, (_, index) => canvas.getByRole('button', { name: `Move Analysis ${index + 1}` })).filter(
      (handle) => handle.getBoundingClientRect().top > box.getBoundingClientRect().top + 60,
    );
    const name = visible[1].getAttribute('aria-label')?.slice('Move '.length) ?? '';
    await pickUp(context, name);
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}');

    const area = dropArea(canvasElement);
    await expect(area?.tagName).toBe('DIV');
    const headings = within(canvas.getByRole('table', { name: 'Items of Analysis' })).getAllByRole('rowgroup')[0];
    await waitFor(() => expect(area?.getBoundingClientRect().top).toBeGreaterThanOrEqual(headings.getBoundingClientRect().bottom - 1));
    await userEvent.keyboard(' ');

    await waitFor(() => expect(args.onMove).toHaveBeenCalledOnce());
    const position = Number(name.split(' ')[1]);
    await expect(args.onMove).toHaveBeenCalledWith({ id: name, groupId: 'Analysis', parentId: null, afterId: `Analysis ${position - 7}` });
  },
};

export const PointerInATable: Story = {
  args: { table: true },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Report' }));
    // Over the names of the columns: the first place of the group
    const headings = within(canvas.getByRole('table', { name: 'Items of Analysis' })).getAllByRole('columnheader')[0];
    await userEvent.pointer({ coords: { clientX: x, clientY: middleOf(headings).y } });
    await announced(canvasElement, 'Position 1, level 1, in Analysis.');
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Report', groupId: 'Analysis', parentId: null, afterId: null }),
    );
  },
};

const flat = {
  maxDepth: 1,
  areas: [
    { name: 'Constraints', nodes: [{ name: 'Azure' }, { name: 'Deadline' }] },
    { name: 'Assumptions', nodes: [{ name: 'Translations' }, { name: 'Test data' }] },
    { name: 'Exclusions', nodes: [] },
  ],
} satisfies Partial<DemoProps>;

/** With one level, nothing mentions levels: not the drop area, the announcements nor the instructions */
export const FlatGroups: Story = {
  args: flat,
  play: async (context) => {
    const { args, canvas, canvasElement, userEvent } = context;
    await expect(canvas.getByRole('button', { name: 'Move Azure' })).toHaveAccessibleDescription(
      'To move an item, press Space or Enter on its handle. Use the up and down arrow keys to change its place, Space or Enter to drop it, or Escape to cancel.',
    );
    await pickUp(context, 'Translations');
    await announced(canvasElement, 'Picked up Translations. Position 1, in Assumptions.');
    await expect(dropArea(canvasElement)).toHaveTextContent(/^Translations$/);
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await announced(canvasElement, 'Position 2, in Assumptions.');
    await userEvent.keyboard('{Enter}');

    await announced(canvasElement, 'Translations dropped. Position 2, in Assumptions.');
    await expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Translations', groupId: 'Assumptions', parentId: null, afterId: 'Test data' });
  },
};

export const FlatPointerIntoAnotherGroup: Story = {
  args: flat,
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Translations' }));
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());
    const azure = canvas.getByRole('button', { name: 'Move Azure' }).getBoundingClientRect();
    // Sideways changes nothing
    await userEvent.pointer({ coords: { clientX: x + 100, clientY: azure.bottom - 4 } });
    await announced(canvasElement, 'Position 2, in Constraints.');
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Translations', groupId: 'Constraints', parentId: null, afterId: 'Azure' }),
    );
  },
};

export const FlatIntoCollapsedGroup: Story = {
  args: { ...flat, collapsed: ['Constraints'] },
  play: async (context) => {
    const { args, canvasElement, userEvent } = context;
    await pickUp(context, 'Translations');
    await userEvent.keyboard('{ArrowUp}');
    await announced(canvasElement, 'At the end, in Constraints.');
    await userEvent.keyboard('{Enter}');

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Translations', groupId: 'Constraints', parentId: null, afterId: 'Deadline' }),
    );
  },
};

export const FlatIntoEmptyGroup: Story = {
  args: flat,
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const { x } = await lift(userEvent, canvas.getByRole('button', { name: 'Move Test data' }));
    await waitFor(() => expect(dropArea(canvasElement)).not.toBeNull());
    const { y } = middleOf(canvas.getByRole('heading', { name: 'Exclusions' }));
    await userEvent.pointer({ coords: { clientX: x, clientY: y } });
    await announced(canvasElement, 'Position 1, in Exclusions.');
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() =>
      expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'Test data', groupId: 'Exclusions', parentId: null, afterId: null }),
    );
  },
};
