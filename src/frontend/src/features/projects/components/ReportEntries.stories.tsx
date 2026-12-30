import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { emptyExport, exportBlock, exportBoundary, exportDocument, exportRisk, exportSection } from '../export/exportSamples';
import type { EntriesBlock } from '../export/blocks';
import { ReportEntries } from './ReportEntries';
import { ReportSection } from './ReportSection';
import styles from './ReportStories.module.scss';

const meta = {
  title: 'Projects/Report/ReportEntries',
  component: ReportEntries,
  args: { entries: [] },
} satisfies Meta<typeof ReportEntries>;

export default meta;
type Story = StoryObj<typeof meta>;

const boundaryGroups = ['boundaries-exclusion', 'boundaries-assumption', 'boundaries-constraint'];

/** As a client gets them, with the explanation of each group */
export const Boundaries: Story = {
  render: () => (
    <div className={styles.Report}>
      {boundaryGroups.map((key) => (
        <ReportSection key={key} section={exportSection(key, { parts: ['boundaries'] })} />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('list')).toHaveLength(3);
  },
};

export const BoundariesWithDetails: Story = {
  render: () => (
    <div className={styles.Report}>
      {boundaryGroups.map((key) => (
        <ReportSection key={key} section={exportSection(key)} />
      ))}
    </div>
  ),
};

export const Risks: Story = { args: exportBlock('entries', 'risk-list') };

const single = (block: EntriesBlock) => ({ entries: block.entries.slice(0, 1) });

export const RiskNotRated: Story = {
  args: single(exportBlock('entries', 'risk-list', { from: { ...emptyExport, risks: [exportRisk('The client changes the billing system')] } })),
};

export const OutdatedSource: Story = {
  args: single(
    exportBlock('entries', 'boundaries-exclusion', {
      from: {
        ...emptyExport,
        boundaries: [exportBoundary('No mobile app', { sourceDocumentId: 'Offer 2024', description: 'The web works on phones.\nAn app can follow.' })],
        documents: [exportDocument('Offer 2024', { state: 'outdated' })],
      },
    }),
  ),
};

export const PhoneWidth: Story = { args: Risks.args, globals: { viewport: { value: 'mobile1', isRotated: false } } };
export const BoundariesOnAPhone: Story = { render: Boundaries.render, globals: { viewport: { value: 'mobile1', isRotated: false } } };
