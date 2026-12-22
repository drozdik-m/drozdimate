import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { SortableList, type SortableMove } from './SortableList';
import styles from './SortableList.stories.module.scss';

interface Row {
  id: string;
  name: string;
  locked?: boolean;
}

const areas: Row[] = [
  { id: 'analysis', name: 'Analysis' },
  { id: 'design', name: 'Design' },
  { id: 'implementation', name: 'Implementation' },
  { id: 'project-management', name: 'Project management' },
  { id: 'delivery', name: 'Delivery' },
  { id: 'others', name: 'Others' },
];

const manyRows: Row[] = Array.from({ length: 20 }, (_, index) => ({ id: `area-${index + 1}`, name: `Area ${index + 1}` }));

interface DemoProps {
  items: Row[];
  onMove: (move: SortableMove) => void;
  disabled?: boolean;
  scroll?: boolean;
}

// The stories own the order and accept every move, as the page does with its optimistic update
function Demo({ items: initial, onMove, disabled, scroll }: DemoProps) {
  const [items, setItems] = useState(initial);

  return (
    <div className={scroll ? styles.Scroll : undefined}>
      <SortableList.Root
        items={items}
        label="Areas"
        getItemLabel={(item) => item.name}
        disabled={disabled}
        onMove={(move) => {
          onMove(move);
          setItems((current) => {
            const next = [...current];
            const [moved] = next.splice(move.fromIndex, 1);
            if (moved) next.splice(move.toIndex, 0, moved);
            return next;
          });
        }}
      >
        {(item, index) => (
          <SortableList.Item key={item.id} id={item.id} index={index} disabled={item.locked}>
            <div className={styles.Row}>
              <SortableList.Handle />
              <span className={styles.Name}>{item.name}</span>
              {item.locked && <span className={styles.Muted}>Not saved yet</span>}
            </div>
          </SortableList.Item>
        )}
      </SortableList.Root>
    </div>
  );
}

const meta = {
  title: 'Components/SortableList',
  component: Demo,
  args: { items: areas, onMove: fn() },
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

/** The live region dnd-kit adds to the page for announcements */
const announcement = () => document.querySelector('[id^="dnd-kit-announcement"]')?.textContent ?? '';

/** dnd-kit registers handles a moment after they mount; it marks them once it listens to their keys */
const whenReady = (handle: HTMLElement) => waitFor(() => expect(handle).toHaveAttribute('aria-roledescription'));

/** The item names in the order shown, without the copy dnd-kit leaves at the drop place during a drag */
const names = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll('li:not([data-dnd-placeholder])')).map((item) => item.textContent);

export const Idle: Story = {};

export const KeyboardMove: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Analysis' });
    await whenReady(handle);
    handle.focus();

    await userEvent.keyboard(' ');
    await waitFor(() => expect(announcement()).toBe('Picked up Analysis, position 1 of 6.'));

    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(names(canvasElement)[1]).toBe('Analysis'));
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(names(canvasElement)[2]).toBe('Analysis'));
    await waitFor(() => expect(announcement()).toBe('Analysis moved to position 3 of 6.'));

    await userEvent.keyboard(' ');
    await waitFor(() => expect(announcement()).toBe('Analysis dropped at position 3 of 6.'));
    await expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'analysis', fromIndex: 0, toIndex: 2 });
    await waitFor(() => expect(names(canvasElement)).toEqual(['Design', 'Implementation', 'Analysis', 'Project management', 'Delivery', 'Others']));
    // Focus stays on the moved item's handle
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Move Analysis' })).toHaveFocus());
  },
};

export const EscapeCancels: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Delivery' });
    await whenReady(handle);
    handle.focus();

    await userEvent.keyboard(' ');
    await waitFor(() => expect(announcement()).toBe('Picked up Delivery, position 5 of 6.'));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(names(canvasElement)[3]).toBe('Delivery'));
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(announcement()).toBe('Move cancelled, Delivery stays at position 5.'));
    await expect(names(canvasElement)[4]).toBe('Delivery');
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

export const PointerDrag: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Others' });
    const target = canvas.getByRole('button', { name: 'Move Design' });
    const from = handle.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = from.left + from.width / 2;
    await whenReady(handle);

    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: handle, coords: { clientX: x, clientY: from.top + from.height / 2 } },
      { coords: { clientX: x, clientY: from.top } },
      { coords: { clientX: x, clientY: (from.top + to.top) / 2 } },
      { coords: { clientX: x, clientY: to.top + to.height / 2 } },
      { coords: { clientX: x, clientY: to.top + to.height / 4 } },
    ]);
    await waitFor(() => expect(names(canvasElement)[1]).toBe('Others'));
    // The lifted handle ignores the pointer while it moves, so the button is released over the page
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });

    await waitFor(() => expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'others', fromIndex: 5, toIndex: 1 }));
  },
};

export const DisabledItem: Story = {
  args: {
    items: [...areas.slice(0, 2), { id: 'draft', name: 'Testing', locked: true }, ...areas.slice(2)],
  },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Testing' });
    await whenReady(handle);
    // Disabled but focusable, so focus can land on it after a neighbouring row goes away
    handle.focus();
    await expect(handle).toHaveFocus();
    await expect(handle).toHaveAttribute('aria-disabled', 'true');

    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard(' ');

    await expect(names(canvasElement)[2]).toContain('Testing');
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

export const WholeListDisabled: Story = {
  args: { disabled: true },
};

export const SingleItem: Story = {
  args: { items: [{ id: 'implementation', name: 'Implementation' }] },
};

export const Empty: Story = {
  args: { items: [] },
};

export const LongListScrolling: Story = {
  args: { items: manyRows },
  render: (args) => <Demo {...args} scroll />,
};

export const LongNames: Story = {
  args: {
    items: [
      { id: 'long', name: 'An area with a very long name that has to wrap onto several lines on a narrow screen' },
      ...areas.slice(0, 2),
    ],
  },
};

/** The library drops its drop and move animations by itself when the system asks for less motion */
export const ReducedMotion: Story = {
  parameters: {
    docs: { description: { story: 'Turn on "reduce motion" in the system settings, then move an item: it jumps without animating.' } },
  },
};

export const MobileViewport: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    // Only the handles capture touch; anywhere else a swipe scrolls the page
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Move Analysis' })).touchAction).toBe('none');
    const row = canvasElement.querySelector('li');
    await expect(row && getComputedStyle(row).touchAction).toBe('auto');
  },
};
