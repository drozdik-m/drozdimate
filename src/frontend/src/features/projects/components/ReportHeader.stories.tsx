import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { exportEstimate, emptyExport, exportSection } from '../export/exportSamples';
import type { ProjectExport } from '../api/projectExport';
import type { ExportPartId } from '../export/exportParts';
import type { EffortUnit } from '../summary/effortUnit';
import { ReportHeader, type ReportHeaderProps } from './ReportHeader';
import { ReportSection } from './ReportSection';
import styles from './ReportStories.module.scss';

interface BeginningProps extends ReportHeaderProps {
  unit: EffortUnit;
  from?: ProjectExport;
  /** Everything unless given */
  parts?: readonly ExportPartId[];
}

function Beginning({ from, parts, ...header }: BeginningProps) {
  return (
    <div className={styles.Report}>
      <ReportHeader {...header} />
      <ReportSection section={exportSection('final-numbers', { from, parts, unit: header.unit })} />
    </div>
  );
}

const meta = {
  title: 'Projects/Report/ReportHeader',
  component: ReportHeader,
  args: { projectName: 'Test project', exportedAt: '2026-12-30T12:00:00+00:00', unit: 'mh', note: '', memberName: 'Jana Nováková' },
  render: (args) => <Beginning {...args} />,
} satisfies Meta<typeof ReportHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

/** With the final numbers below it, as every report for a colleague begins */
export const WithNote: Story = { args: { note: 'Valid until 31 January 2027.\nPrices do not include travel.' } };
export const OfVariant: Story = { args: { ...WithNote.args, variantName: 'Basic portal' } };
export const WithoutNote: Story = {};

/** A client gets one number, without a word about the warranty */
export const ForClient: Story = { args: WithNote.args, render: (args) => <Beginning {...args} parts={['final-numbers']} /> };

/** No e-mail address takes the place of the name */
export const MemberWithoutName: Story = {
  args: { memberName: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^Exported on/)).toHaveTextContent(/^Exported on 30 Dec 2026 ·/);
  },
};

export const LongNote: Story = { args: { note: 'The estimate covers the first release only. '.repeat(24).slice(0, 1000) } };
export const ManDays: Story = { args: { unit: 'md' } };

export const NoWarranty: Story = {
  render: (args) => (
    <Beginning
      {...args}
      from={{ ...emptyExport, warranty: 0, estimate: { ...exportEstimate, final: { ...exportEstimate.final, withWarranty: exportEstimate.final.withoutWarranty } } }}
    />
  ),
};

export const LongNames: Story = {
  args: {
    projectName: `Customer portal of the municipal utility with online payments, meter readings and ${'Störungsmeldung'.repeat(5)}`,
    memberName: `Anna-Maria ${'Wolfeschlegelsteinhausen'.repeat(3)}`,
  },
};

export const PhoneWidth: Story = { args: WithNote.args, globals: { viewport: { value: 'mobile1', isRotated: false } } };
