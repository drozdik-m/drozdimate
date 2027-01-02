import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { VariantsExplained } from './VariantsExplained';

const meta = {
  title: 'Projects/Variants/VariantsExplained',
  component: VariantsExplained,
  args: { onAddModule: fn() },
} satisfies Meta<typeof VariantsExplained>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EmptySection: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add module' }));
    await expect(args.onAddModule).toHaveBeenCalledOnce();
  },
};
export const PhoneWidth: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
