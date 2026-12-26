import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { WorkItemDemo, type WorkItemDemoProps } from './WorkItemDemo';
import { demoItem, type DemoNumbers } from './workItemDemoData';

const login = [
  demoItem('Login', { estimate: [4, 12, 6] }),
  demoItem('Form', { parent: 'Login', description: 'Two fields and a button.\n\nThe password can be shown.' }),
  demoItem('Fields', { parent: 'Form', estimate: [1, 6, 2] }),
  demoItem('Reset', { parent: 'Login', name: 'Password reset' }),
  demoItem('Report', { estimate: [2.5, 8, 4] }),
];
const eightLevels = Array.from({ length: 8 }, (_, index) =>
  demoItem(`${index + 1}`, { parent: index === 0 ? undefined : `${index}`, name: `Item on level ${index + 1}`, estimate: index === 7 ? [1, 6, 2] : undefined }),
);

const meta = {
  title: 'Projects/WorkItemRow',
  component: WorkItemDemo,
  decorators: [withRouter],
  args: { items: login },
} satisfies Meta<typeof WorkItemDemo>;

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

export const Leaf: Story = { args: { items: [demoItem('Report')] } };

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
    items: [...login, demoItem('Export', { description: 'As a spreadsheet, with one sheet per area.' }), demoItem('Import')],
    statuses: {
      Report: { isGone: true, nameFailure: { reason: 'missing', message: 'This item was deleted by someone else.' } },
      Export: { isGone: true, descriptionFailure: { reason: 'missing', message: 'This item was deleted by someone else.' } },
      Import: {
        isGone: true,
        estimateFailure: { reason: 'missing', message: 'This item was deleted by someone else.' },
        typedEstimate: { optimistic: '1', pessimistic: '6', mostLikely: '' },
      },
    },
  },
};

export const DeletedWithItsArea: Story = {
  args: { ...DeletedBySomeoneElse.args, areaGone: true },
};

export const LongName: Story = {
  args: {
    items: [demoItem('Long', { name: 'Login form with a password that can be shown, a link to reset it, and a second factor for people who work from outside the office, with a remembered device' }), demoItem('Report')],
    width: 'phone',
  },
};

/** 328 points wide, a phone of 360 points without the page's edges. The name keeps at least 80 points on level 8 (FR-013) */
export const Narrow: Story = {
  args: { items: eightLevels, width: 'phone' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    // The name and E in every row, under the names of these two columns
    const expected = Array.from(canvasElement.querySelectorAll('[data-estimate="expected"]')).map((cell) => cell.getBoundingClientRect());
    await expect(expected).toHaveLength(eightLevels.length);
    for (const heading of canvasElement.querySelectorAll('[data-column="expected"]')) {
      await expect(heading.getBoundingClientRect().right).toBe(expected[0].right);
    }
    const headings = canvas.getAllByRole('columnheader').map((heading) => heading.getAttribute('aria-label') ?? heading.textContent);
    await expect(headings.filter((heading) => /Work item|Expected|Optimistic|Pessimistic|Most likely/.test(heading))).toEqual([
      'Work item',
      'Expected, in man-hours',
    ]);
    const name = rowOf(canvasElement, '8').querySelector('[data-part="name"]') as HTMLElement;
    await expect(name.getBoundingClientRect().width).toBeGreaterThanOrEqual(80);

    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Item on level 8' }));
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await expect(within(menu).getByRole('menuitem', { name: /Add child/ })).toHaveAttribute('aria-disabled', 'true');
  },
};

/** On a phone, three labelled inputs unfold below the row, from E or from the menu, with "Done" and "Cancel" (FR-012, research R-10) */
export const NarrowEditing: Story = {
  args: { items: eightLevels, width: 'phone', touch: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const expectedButton = (value: string) => canvas.findByRole('button', { name: `Estimate Item on level 8: expected ${value} man-hours` });
    const input = (label: string) => canvas.getByRole<HTMLInputElement>('textbox', { name: `${label} of Item on level 8` });
    const retype = async (label: string, text: string) => {
      await userEvent.clear(input(label));
      await userEvent.type(input(label), text);
    };

    await userEvent.click(await expectedButton('2.5'));
    await waitFor(() => expect(input('Optimistic')).toHaveFocus());
    const row = rowOf(canvasElement, '8');
    const tree = row.closest('[role="table"]') as HTMLElement;
    for (const label of ['Optimistic', 'Pessimistic', 'Most likely']) {
      await expect(input(label).inputMode).toBe('decimal');
      await expect(within(row).getByText(label)).toBeVisible();
      await expect(input(label).getBoundingClientRect().top).toBeGreaterThan((row.querySelector('[data-part="name"]') as HTMLElement).getBoundingClientRect().bottom - 1);
      await expect(input(label).getBoundingClientRect().right).toBeLessThanOrEqual(tree.getBoundingClientRect().right);
    }
    await expect(tree.scrollWidth).toBeLessThanOrEqual(tree.clientWidth);

    // "Cancel" must not store first, although pressing it could take the focus from the input
    await retype('Optimistic', '2');
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel the estimate of Item on level 8' }));
    await waitFor(async () => expect(await expectedButton('2.5')).toHaveFocus());

    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Item on level 8' }));
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Estimate' }));
    await waitFor(() => expect(input('Optimistic')).toHaveFocus());
    await retype('Optimistic', '2');
    await retype('Pessimistic', '7');
    await retype('Most likely', '3');
    await userEvent.click(canvas.getByRole('button', { name: 'Done with the estimate of Item on level 8' }));
    await waitFor(async () => expect(await expectedButton('3.5')).toHaveFocus());
  },
};

const twoAreas = [
  ...eightLevels,
  demoItem('Report', { estimate: [1000, 1000, 1000] }),
  demoItem('Sketches', { area: 'Design' }),
  demoItem('Icons', { parent: 'Sketches', area: 'Design', estimate: [0.25, 999.75, 1.5] }),
  demoItem('Photos', { parent: 'Sketches', area: 'Design', estimate: [0, 0.5, 0.25] }),
];
/** The widest number someone can type in good faith: it is above the limit, so it is not stored */
const tooMuch: WorkItemDemoProps['statuses'] = {
  Photos: {
    typedEstimate: { optimistic: '1000.25', pessimistic: '1000.25', mostLikely: '1000.25' },
    estimateFailure: { reason: 'refused', message: 'An effort must be from 0 to 1,000 man-hours.' },
  },
};

/** Every number column has one place on all levels and in all areas, a name on level 8 has 80 points, and "1000.25" fits (FR-009, SC-009) */
const expectColumns: Story['play'] = async ({ canvasElement }) => {
  for (const column of ['optimistic', 'pessimistic', 'mostLikely', 'expected']) {
    const boxes = Array.from(canvasElement.querySelectorAll(`[data-estimate="${column}"]`)).map((cell) => cell.getBoundingClientRect());
    await expect(boxes).toHaveLength(twoAreas.length);
    await expect(new Set(boxes.map(({ left, right }) => `${left} ${right}`)).size).toBe(1);
    await expect(boxes[0].width).toBeCloseTo(76, 0);
  }
  const name = rowOf(canvasElement, '8').querySelector('[data-part="name"]') as HTMLElement;
  await expect(name.getBoundingClientRect().width).toBeGreaterThanOrEqual(80);
  for (const button of canvasElement.querySelectorAll<HTMLElement>('[data-estimate] button')) {
    await expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
  }
  const tree = rowOf(canvasElement, '8').closest('[role="table"]') as HTMLElement;
  await expect(tree.scrollWidth).toBeLessThanOrEqual(tree.clientWidth);
};

export const Width40: Story = { args: { items: twoAreas, statuses: tooMuch, width: 'width40' }, play: expectColumns };
export const Width40Touch: Story = { args: { items: twoAreas, statuses: tooMuch, width: 'width40', touch: true }, play: expectColumns };
export const Width48: Story = { args: { items: twoAreas, statuses: tooMuch, width: 'width48' }, play: expectColumns };
export const Width48Touch: Story = { args: { items: twoAreas, statuses: tooMuch, width: 'width48', touch: true }, play: expectColumns };
export const Width64: Story = { args: { items: twoAreas, statuses: tooMuch, width: 'width64' }, play: expectColumns };
export const Width64Touch: Story = { args: { items: twoAreas, statuses: tooMuch, width: 'width64', touch: true }, play: expectColumns };

/** The name and E in every row, on two lines. E of a leaf opens its inputs, as "Estimate" in the menu does */
export const NarrowTouch: Story = {
  args: { items: twoAreas, width: 'phone', touch: true },
  play: async ({ canvasElement }) => {
    const row = rowOf(canvasElement, '8');
    await expect((row.querySelector('[data-part="name"]') as HTMLElement).getBoundingClientRect().width).toBeGreaterThanOrEqual(80);
    const button = within(row).getByRole('button', { name: 'Estimate Item on level 8: expected 2.5 man-hours' });
    const { width, height } = button.getBoundingClientRect();
    await expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await expect(within(row).queryByRole('button', { name: /Optimistic of/ })).not.toBeInTheDocument();
    // What a row off the screen reserves is what it takes on the screen
    const item = row.parentElement as HTMLElement;
    const reserved = Number.parseFloat(getComputedStyle(item).containIntrinsicBlockSize.replace('auto', ''));
    await expect(Math.abs(reserved - item.getBoundingClientRect().height)).toBeLessThanOrEqual(1);
  },
};

// As SC-004 asks: 1,000 items over 6 areas and 4 levels, all expanded.
// 67 trees of ten items, 7 of them leaves, and 330 leaves on the top level: 799 estimated leaves and 201 branches
const sampleNumbers: DemoNumbers = [1, 6, 2];
const thousand = [
  ...Array.from({ length: 67 }, (_, branch) => {
    const area = `Area ${(branch % 6) + 1}`;
    const id = (index: number) => `${branch}-${index}`;
    const parentOf = (index: number) => (index === 0 ? undefined : index < 4 ? id(0) : index < 7 ? id(1) : id(4));
    const isBranch = (index: number) => index === 0 || index === 1 || index === 4;
    return Array.from({ length: 10 }, (_, index) =>
      demoItem(id(index), {
        parent: parentOf(index),
        name: `Item ${id(index)}`,
        description: index % 3 === 0 ? 'Two sentences. That is all.' : '',
        area,
        estimate: isBranch(index) ? undefined : sampleNumbers,
      }),
    );
  }).flat(),
  ...Array.from({ length: 330 }, (_, index) => demoItem(`top-${index}`, { name: `Item ${index}`, area: `Area ${(index % 6) + 1}`, estimate: sampleNumbers })),
];

/** The only story with 1,000 rows. It is measured against SC-004; its accessibility is that of the other stories */
export const ThousandRows: Story = {
  args: { items: thousand },
  parameters: { a11y: { test: 'off' } },
  tags: ['!autodocs'],
  // Only a count: finding elements by role among so many takes longer than what is measured
  play: ({ canvasElement }) => expect(canvasElement.querySelectorAll('[data-work-item]')).toHaveLength(1000),
};
