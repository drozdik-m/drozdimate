import type { Meta, StoryObj } from '@storybook/react-vite';
import { Layers, MoveHorizontal, ShieldAlert } from 'lucide-react';
import { withRouter } from '@/storybook/withRouter';
import { InfoNote } from './InfoNote';
import { SectionLink } from './SectionLink';
import { SummarySection } from './SummarySection';

const meta = {
  title: 'Projects/Summary/SummarySection',
  component: SummarySection,
  decorators: [withRouter],
  args: { title: 'Estimation', children: <p>The content of the section.</p> },
} satisfies Meta<typeof SummarySection>;

export default meta;
type Story = StoryObj<typeof meta>;

const note = <InfoNote label="About Widest estimates">An explanation.</InfoNote>;

export const WithIcon: Story = { args: { icon: Layers, links: <SectionLink projectId="demo" to="workItems" /> } };
export const WithoutIcon: Story = {
  args: {
    title: 'Final numbers',
    links: (
      <>
        <SectionLink projectId="demo" to="workItems" />
        <SectionLink projectId="demo" to="risks" />
      </>
    ),
  },
};
export const Guidance: Story = {
  args: { title: 'Widest estimates', icon: MoveHorizontal, guidance: true, note, links: <SectionLink projectId="demo" to="workItems" /> },
};
export const InsideAnother: Story = {
  args: {
    title: 'Risks',
    icon: ShieldAlert,
    children: (
      <SummarySection title="Costliest on average" level={4} guidance note={<InfoNote label="About Costliest on average">An explanation.</InfoNote>}>
        <p>The content of the inner part.</p>
      </SummarySection>
    ),
  },
};
export const LongHeading: Story = {
  args: { ...Guidance.args, title: 'A heading that is much longer than any of the headings which the Summary has today, so it needs several lines' },
};
export const PhoneWidth: Story = {
  args: Guidance.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
