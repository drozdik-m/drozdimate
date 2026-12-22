import type { Meta, StoryObj } from '@storybook/react-vite';
import { Copy, Ellipsis, Plus, Trash2 } from 'lucide-react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { IconButton } from '@/components/ui/Button';
import { Menu, MenuItem } from './Menu';

const onSelect = fn();

const meta = {
  title: 'Components/Menu',
  component: Menu,
  tags: ['autodocs'],
  args: {
    align: 'start',
    trigger: <IconButton label="More actions" icon={<Ellipsis />} size="sm" />,
    children: (
      <>
        <MenuItem icon={<Plus />} onSelect={onSelect} disabled note="Work items can have at most 8 levels.">
          Add child
        </MenuItem>
        <MenuItem icon={<Copy />} onSelect={onSelect}>
          Duplicate
        </MenuItem>
        <MenuItem icon={<Trash2 />} onSelect={onSelect} danger>
          Delete
        </MenuItem>
      </>
    ),
  },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Shows a disabled item with its reason and a danger item */
export const Open: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
  },
};

export const Keyboard: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('menu');
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveFocus());
    await expect(canvas.getByRole('button', { hidden: true })).toHaveAttribute('aria-expanded', 'true');
  },
};
