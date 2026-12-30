import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { boundaryDescriptionMaxLength } from '../limits';
import { BoundaryDetailsPanel } from './BoundaryDetailsPanel';
import { BoundaryGroups } from './BoundaryGroups';
import { demoBoundary, demoDocuments } from './boundaryDemoData';

const hosting = demoBoundary('hosting', { text: 'All data stays in the European Union.' });
const filled = { ...hosting, description: 'Agreed at the first meeting.\n\nBackups count too.', sourceDocumentId: 'notes' };

const meta = {
  title: 'Projects/BoundaryDetailsPanel',
  component: BoundaryDetailsPanel,
  args: {
    boundary: filled,
    projectId: 'demo',
    documents: { state: 'loaded', items: demoDocuments },
    onSourceChange: fn(),
    onStore: fn(),
    onClose: fn(),
    onDraftChange: fn(),
    actions: { onRetry: fn(), onDiscard: fn(), onLoadLatest: fn() },
  },
  decorators: [
    (Story) => (
      <BoundaryGroups groups={[]} onMove={fn()}>
        <Story />
      </BoundaryGroups>
    ),
    withRouter,
  ],
} satisfies Meta<typeof BoundaryDetailsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { boundary: hosting },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveFocus();
    await expect(canvas.getByRole('combobox')).toHaveTextContent('No source');
  },
};

export const Filled: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox')).toHaveTextContent('Meeting notes of March Outdated');
  },
};

/** The choice is stored at once, also while the description is too long */
export const OverTheLimit: Story = {
  args: { boundary: { ...filled, description: 'd'.repeat(boundaryDescriptionMaxLength - 2) } },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('textbox'));
    await userEvent.keyboard('{Control>}{End}{/Control}');
    await userEvent.paste('12345');
    await userEvent.click(canvas.getByRole('combobox'));
    const option = await within(canvasElement.ownerDocument.body).findByRole('option', { name: 'Project brief' });
    await userEvent.click(option);
    await waitFor(() => expect(args.onSourceChange).toHaveBeenCalledWith('brief'));
    await expect(args.onStore).not.toHaveBeenCalled();
    await expect(canvas.getByText(/cannot be longer than 5,000 characters/)).toBeInTheDocument();
  },
};

export const LoadingDocuments: Story = { args: { documents: { state: 'loading' } } };

export const NoDocuments: Story = { args: { boundary: hosting, documents: { state: 'loaded', items: [] } } };

export const DocumentsFailed: Story = { args: { documents: { state: 'failed', onRetry: fn(), retrying: false } } };

export const Conflict: Story = {
  args: { failure: { reason: 'changed', message: 'Someone changed this boundary after you opened it, so your change was not saved.' } },
};

export const Phone: Story = {
  args: { boundary: { ...filled, sourceDocumentId: 'long' } },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
