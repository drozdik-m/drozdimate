import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { TotalNote } from '../estimation/notes';
import { defaultEstimation } from '../limits';
import { EffortSummary } from './EffortSummary';

const meta = {
  title: 'Projects/EffortSummary',
  component: EffortSummary,
  decorators: [withRouter],
  args: {
    kind: 'project',
    name: 'the project',
    leafCount: 100,
    missingCount: 14,
    expected: 2529,
    range: { low: 2179, high: 2879 },
    confidence: 80,
    note: <TotalNote of="project" projectId="demo" settings={defaultEstimation} />,
  },
} satisfies Meta<typeof EffortSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Project: Story = {};
export const EverythingEstimated: Story = { args: { missingCount: 0 } };
export const NothingEstimated: Story = { args: { missingCount: 100, expected: 0, range: { low: 0, high: 0 } } };
export const EqualEnds: Story = { args: { leafCount: 1, missingCount: 0, expected: 12, range: { low: 12, high: 12 } } };
export const SmallNumbers: Story = { args: { leafCount: 1, missingCount: 0, expected: 2.5, range: { low: 1.4, high: 3.6 } } };
export const LargeNumbers: Story = { args: { leafCount: 1000, missingCount: 0, expected: 1_000_000, range: { low: 912_345, high: 1_087_655 } } };
export const WithoutRange: Story = { args: { range: undefined, confidence: undefined, note: undefined } };
export const OfVariant: Story = { args: { variantName: 'Basic portal' } };
export const OfVariantWithLongName: Story = {
  args: { variantName: 'Portal for households, companies and their accountants, 2027' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
export const PhoneWidth: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };

/** In the heading of an area it takes the columns of the rows; see WorkItemAreaHeading */
export const Area: Story = {
  args: {
    kind: 'area',
    name: 'Backend',
    leafCount: 22,
    missingCount: 2,
    expected: 490,
    range: { low: 406, high: 574 },
    confidence: undefined,
    note: <TotalNote of="area" projectId="demo" settings={defaultEstimation} />,
  },
};

/** Looks as before. Screen readers and the note say whose number it is */
export const AreaOfVariant: Story = {
  args: { ...Area.args, variantName: 'Basic portal', note: <TotalNote of="area" variantName="Basic portal" projectId="demo" settings={defaultEstimation} /> },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About the total of Backend' }));
    const note = await screen.findByText(/^The expected effort of this area/);
    await waitFor(() => expect(note).toBeVisible());
    await expect(note).toHaveTextContent('The expected effort of this area in Basic portal, and the target range.');
  },
};

export const NoteOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'About the total of the project' }));
    const note = await screen.findByRole('dialog', { name: 'About the total of the project' });
    await waitFor(() => expect(within(note).getByRole('link', { name: 'Estimation settings' })).toBeVisible());
    await expect(within(note).getByText('In use: confidence 80 %, correlation 0.2, spread divisor 6')).toBeVisible();
  },
};
