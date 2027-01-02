import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { NewVariantCard } from './NewVariantCard';
import { demoVariants, tenVariants } from './variantDemoData';

const meta = {
  title: 'Projects/Variants/NewVariantCard',
  component: NewVariantCard,
  args: { names: demoVariants.map(({ name }) => name), onAdd: fn() },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: '18rem' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NewVariantCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Escape closes the input, and the focus returns to the button */
export const Empty: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add variant' }));
    await expect(canvas.getByRole('textbox', { name: 'New variant' })).toHaveFocus();
    await userEvent.keyboard('Premium portal{Enter}');
    await expect(args.onAdd).toHaveBeenCalledExactlyOnceWith('Premium portal');
    await userEvent.keyboard('{Escape}');
    await expect(canvas.getByRole('button', { name: 'Add variant' })).toHaveFocus();
  },
};

export const Typing: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add variant' }));
  },
};

export const NameTaken: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add variant' }));
    await userEvent.keyboard('basic portal{Enter}');
    await expect(canvas.getByRole('alert')).toBeVisible();
    await expect(args.onAdd).not.toHaveBeenCalled();
  },
};

export const AtTheLimit: Story = { args: { names: tenVariants.map(({ name }) => name) } };
export const WithoutAnyVariant: Story = { args: { names: [] } };
