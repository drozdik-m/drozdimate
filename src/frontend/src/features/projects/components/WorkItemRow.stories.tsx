import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState, type ReactNode } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { SortableTree } from '@/components/ui/SortableTree';
import type { WorkItem } from '../api';
import { statusOf, type WorkItemStatus } from '../workItems/pendingWorkItems';
import { flattenWorkItems, rowsOfArea } from '../workItems/workItemTree';
import { WorkItemAreaHeading } from './WorkItemAreaHeading';
import { WorkItemRow, type WorkItemRowActions } from './WorkItemRow';
import styles from './WorkItemRow.stories.module.scss';
import { WorkItemTree } from './WorkItemTree';

const item = (id: string, parentWorkItemId: string | null = null, name = id, description = '', areaId = 'Analysis'): WorkItem => ({
  id,
  areaId,
  parentWorkItemId,
  name,
  description,
  version: 'v1',
});

const actions: WorkItemRowActions = {
  onToggle: fn(),
  onRename: fn(),
  onNameEmpty: fn(),
  onNameDraft: fn(),
  onNameEditing: fn(),
  onAddChild: fn(),
  onDescribe: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
  onRetry: fn(),
  onDiscard: fn(),
  onLoadLatest: fn(),
  onSaveAsNew: fn(),
};

const login = [
  item('Login'),
  item('Form', 'Login', 'Form', 'Two fields and a button.\n\nThe password can be shown.'),
  item('Fields', 'Form'),
  item('Reset', 'Login', 'Password reset'),
  item('Report'),
];
const eightLevels = Array.from({ length: 8 }, (_, index) => item(`${index + 1}`, index === 0 ? null : `${index}`, `Item on level ${index + 1}`));

interface DemoProps {
  items: WorkItem[];
  collapsed?: string[];
  statuses?: Record<string, Partial<WorkItemStatus>>;
  /** Fills the number columns that estimation will add */
  cells?: (item: WorkItem) => ReactNode;
  phone?: boolean;
  areaGone?: boolean;
}

function Demo({ items, collapsed = [], statuses = {}, cells, phone, areaGone }: DemoProps) {
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(new Set(collapsed));
  const areaIds = [...new Set(items.map((entry) => entry.areaId))];
  const areas = useMemo(() => flattenWorkItems(items, collapsedIds), [items, collapsedIds]);
  const statusMap = useMemo(
    () => new Map(Object.entries(statuses).map(([id, status]) => [id, { isNew: false, isSaving: false, isDuplicating: false, isGone: false, ...status }])),
    [statuses],
  );
  const rowActions = useMemo<WorkItemRowActions>(
    () => ({
      ...actions,
      onToggle: (id) =>
        setCollapsedIds((current) => {
          const next = new Set(current);
          if (!next.delete(id)) {
            next.add(id);
          }
          return next;
        }),
    }),
    [],
  );
  const groups = useMemo(
    () =>
      areaIds.map((id) => ({
        id,
        label: id,
        rows: rowsOfArea(areas, id).rows.map((row) => ({
          id: row.item.id,
          label: row.item.name,
          depth: row.level,
          hasChildren: row.isBranch,
          collapsed: row.collapsed,
          lastChildId: row.lastChildId,
          height: row.height,
        })),
      })),
    // The areas follow from the items
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [areas],
  );

  return (
    <div className={phone ? styles.Phone : undefined}>
      <WorkItemTree groups={groups} maxDepth={8} onMove={fn()}>
        {areaIds.map((id) => (
          <SortableTree.Group
            key={id}
            id={id}
            label={`Work items of ${id}`}
            heading={<WorkItemAreaHeading name={id} count={rowsOfArea(areas, id).count} collapsed={false} onToggle={fn()} onAdd={fn()} />}
          >
            {rowsOfArea(areas, id).rows.map((row) => (
              <WorkItemRow
                key={row.item.id}
                item={row.item}
                level={row.level}
                isBranch={row.isBranch}
                collapsed={row.collapsed}
                hiddenCount={row.hiddenCount}
                status={statusOf(statusMap, row.item.id)}
                actions={rowActions}
                areaGone={areaGone}
                cells={cells?.(row.item)}
              />
            ))}
          </SortableTree.Group>
        ))}
      </WorkItemTree>
    </div>
  );
}

const meta = {
  title: 'Projects/WorkItemRow',
  component: Demo,
  args: { items: login },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const rowOf = (canvasElement: HTMLElement, id: string) => canvasElement.querySelector<HTMLElement>(`[data-work-item="${id}"]`) as HTMLElement;

/** Branches with their tint, leaves, a described item, connecting lines */
export const Tree: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('button', { name: 'Items under Login' })).toHaveAttribute('aria-expanded', 'true');
    await expect(rowOf(canvasElement, 'Login')).toHaveTextContent('Level 1, branch');
    await expect(rowOf(canvasElement, 'Fields')).toHaveTextContent('Level 3, item');
    // At most 36 points with a mouse (FR-011)
    await expect(rowOf(canvasElement, 'Login').getBoundingClientRect().height).toBeLessThanOrEqual(36);
  },
};

export const Leaf: Story = { args: { items: [item('Report')] } };

export const CollapsedBranch: Story = {
  args: { collapsed: ['Login'] },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(rowOf(canvasElement, 'Login')).toHaveTextContent('3 items hidden');
    await userEvent.click(canvas.getByRole('button', { name: 'Items under Login' }));
    await expect(rowOf(canvasElement, 'Fields')).toBeVisible();
  },
};

/** Eight levels with eight colors. "Add child" on the last one is unavailable and says why */
export const EveryLevel: Story = {
  args: { items: eightLevels },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const add = canvas.getByRole('button', { name: 'Add child to Item on level 8' });
    await expect(add).toHaveAttribute('aria-disabled', 'true');
    await userEvent.hover(add);
    const tooltip = await within(canvasElement.ownerDocument.body).findByRole('tooltip', undefined, { timeout: 3000 });
    await expect(tooltip).toHaveTextContent('at most 8 levels');
  },
};

export const Described: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button', { name: 'Show the description of Form' }));
    const popover = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Description of Form' });
    await waitFor(() => expect(popover).toBeVisible());
  },
};

/** "Form" is being stored: only its name can be edited */
export const Saving: Story = {
  args: { statuses: { Form: { isNew: true, isSaving: true } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Delete Form' })).toHaveAttribute('aria-disabled', 'true');
    await expect(canvas.getByRole('button', { name: 'Edit Form' })).toBeEnabled();
  },
};

export const NotSaved: Story = {
  args: {
    statuses: {
      Form: { nameFailure: { reason: 'unknown', message: 'The server gave no clear answer.' } },
      Reset: { nameFailure: { reason: 'changed', message: 'Someone changed this item after you opened it, so your change was not saved.' } },
      Report: { descriptionFailure: { reason: 'refused', message: 'The server refused the change.' } },
    },
  },
};

export const DeletedBySomeoneElse: Story = {
  args: {
    items: [...login, item('Export', null, 'Export', 'As a spreadsheet, with one sheet per area.')],
    statuses: {
      Report: { isGone: true, nameFailure: { reason: 'missing', message: 'This item was deleted by someone else.' } },
      Export: { isGone: true, descriptionFailure: { reason: 'missing', message: 'This item was deleted by someone else.' } },
    },
  },
};

export const DeletedWithItsArea: Story = {
  args: { ...DeletedBySomeoneElse.args, areaGone: true },
};

export const LongName: Story = {
  args: {
    items: [item('Long', null, 'Login form with a password that can be shown, a link to reset it, and a second factor for people who work from outside the office, with a remembered device'), item('Report')],
    phone: true,
  },
};

/** 328 points wide, a phone of 360 points without the page's edges. The name keeps at least 80 points on level 8 (FR-013) */
export const Narrow: Story = {
  args: { items: eightLevels, phone: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const name = rowOf(canvasElement, '8').querySelector('[data-part="name"]') as HTMLElement;
    await expect(name.getBoundingClientRect().width).toBeGreaterThanOrEqual(80);

    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Item on level 8' }));
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await expect(within(menu).getByRole('menuitem', { name: /Add child/ })).toHaveAttribute('aria-disabled', 'true');
  },
};

const twoAreas = [...eightLevels, item('Sketches', null, 'Sketches', '', 'Design'), item('Icons', 'Sketches', 'Icons', '', 'Design')];

/** Sample numbers, as estimation will show them: each column lines up on every level and in every area (SC-007) */
export const SampleNumberColumns: Story = {
  args: {
    items: twoAreas,
    cells: (entry) => [3, 5, 8].map((value, index) => <span key={value} data-column={index}>{value * entry.name.length}</span>),
  },
  play: async ({ canvasElement }) => {
    for (const column of [0, 1, 2]) {
      const boxes = Array.from(canvasElement.querySelectorAll(`[data-column="${column}"]`)).map((cell) => cell.getBoundingClientRect());
      await expect(boxes).toHaveLength(twoAreas.length);
      await expect(new Set(boxes.map(({ left, right }) => `${left} ${right}`)).size).toBe(1);
    }
  },
};

// As SC-004 asks: 1,000 items over 6 areas and 4 levels, all expanded. A hundred branches of ten items each
const thousand = Array.from({ length: 100 }, (_, branch) => {
  const areaId = `Area ${(branch % 6) + 1}`;
  const id = (index: number) => `${branch}-${index}`;
  const parentOf = (index: number) => (index === 0 ? null : index < 4 ? id(0) : index < 7 ? id(1) : id(4));
  return Array.from({ length: 10 }, (_, index) =>
    item(id(index), parentOf(index), `Item ${id(index)}`, index % 3 === 0 ? 'Two sentences. That is all.' : '', areaId),
  );
}).flat();

/** The only story with 1,000 rows. It is measured against SC-004; its accessibility is that of the other stories */
export const ThousandRows: Story = {
  args: { items: thousand },
  parameters: { a11y: { test: 'off' } },
  tags: ['!autodocs'],
  // Only a count: finding elements by role among so many takes longer than what is measured
  play: ({ canvasElement }) => expect(canvasElement.querySelectorAll('[data-work-item]')).toHaveLength(1000),
};
