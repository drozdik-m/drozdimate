import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { SaveProblemMessage } from './SaveProblem';

const meta = {
  title: 'Projects/SaveProblemMessage',
  component: SaveProblemMessage,
  decorators: [withRouter],
  args: { subject: 'document', onLoadLatest: fn(), onSaveAsNew: fn(), onDiscard: fn() },
} satisfies Meta<typeof SaveProblemMessage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DocumentChanged: Story = { args: { problem: { kind: 'changed' } } };

export const DocumentGone: Story = {
  args: { problem: { kind: 'documentGone' } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save as new document' }));
    await expect(args.onSaveAsNew).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    await expect(args.onDiscard).toHaveBeenCalledOnce();
  },
};

export const SavingAsNewDocument: Story = { args: { problem: { kind: 'documentGone' }, savingAsNew: true } };

export const ProjectGone: Story = { args: { problem: { kind: 'gone' } } };

export const Failed: Story = {
  args: { problem: { kind: 'failed', message: 'The server could not be reached. Your changes are still here; try again.' } },
};
