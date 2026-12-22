import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { AreaTemplatePicker } from './AreaTemplatePicker';

const meta = {
  title: 'Projects/AreaTemplatePicker',
  component: AreaTemplatePicker,
  args: { onApply: fn(), onAddArea: fn() },
} satisfies Meta<typeof AreaTemplatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TwoTemplates: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Apply Only Implementation' }));
    await expect(args.onApply).toHaveBeenCalledExactlyOnceWith('only-implementation');
  },
};

export const Applying: Story = {
  args: { pending: 'full-software-development' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Apply Full Software Development' })).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.getByRole('button', { name: 'Apply Only Implementation' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Add an area yourself' })).toBeDisabled();
  },
};

export const ErrorWithRetry: Story = {
  args: { error: 'The areas could not be created. Try again.' },
  play: async ({ args, canvas, userEvent }) => {
    // The retry repeats the template applied last
    await userEvent.click(canvas.getByRole('button', { name: 'Apply Full Software Development' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onApply).toHaveBeenLastCalledWith('full-software-development');
    await expect(args.onApply).toHaveBeenCalledTimes(2);
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
