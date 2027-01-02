import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import type { RowModule } from './ModuleChip';
import { RiskDemo } from './RiskDemo';
import { demoRisk } from './riskDemoData';
import { WorkItemDemo } from './WorkItemDemo';
import { demoItem } from './workItemDemoData';

const signIn: RowModule = { name: 'Sign-in', color: 'violet' };
const picture: RowModule = { name: 'Profile picture', color: 'indigo' };

const items = [
  demoItem('accounts', { name: 'User accounts', area: 'Implementation' }),
  demoItem('login', { name: 'Login page', parent: 'accounts', area: 'Implementation', estimate: [8, 12, 20] }),
  demoItem('report', { name: 'Monthly report', area: 'Implementation', estimate: [6, 9, 16], description: 'As a PDF.' }),
  demoItem('gallery', { name: 'Gallery', area: 'Implementation' }),
  demoItem('upload', { name: 'Upload and crop', parent: 'gallery', area: 'Implementation', estimate: [10, 16, 30], description: 'With a preview.' }),
  demoItem('mixed', { name: 'Administration', area: 'Implementation' }),
  demoItem('logs', { name: 'Logs of changes', parent: 'mixed', area: 'Implementation', estimate: [3, 5, 9] }),
  demoItem('moderation', { name: 'Checking of pictures', parent: 'mixed', area: 'Implementation', estimate: [3, 5, 9] }),
];

/** What the chosen variant leaves out stays in its place: hatched, with quieter text and an icon, and still editable (018 FR-026) */
const meta = {
  title: 'Projects/Variants/Rows outside the variant',
  component: WorkItemDemo,
  decorators: [withRouter],
  args: {
    items,
    modules: {
      accounts: signIn,
      login: { ...signIn, from: 'User accounts' },
      gallery: picture,
      upload: { ...picture, from: 'Gallery' },
      moderation: picture,
    },
    outside: ['gallery', 'upload', 'moderation'],
  },
} satisfies Meta<typeof WorkItemDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WorkItems: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getAllByText('Not in “Basic portal”')).toHaveLength(3);
    const row = canvasElement.querySelector('[data-work-item="upload"]') as HTMLElement;
    const surfaceOf = (id: string) => getComputedStyle(canvasElement.querySelector(`[data-work-item="${id}"]`) as HTMLElement, '::before');
    await expect(surfaceOf('upload').backgroundImage).toContain('repeating-linear-gradient');
    await expect(surfaceOf('login').backgroundImage).toBe('none');
    // A parent outside looks like the items below it, not like other parents
    await expect(surfaceOf('gallery').backgroundColor).toBe(surfaceOf('upload').backgroundColor);
    await expect(surfaceOf('mixed').backgroundImage).toBe('none');
    await expect(getComputedStyle(row).opacity).toBe('1');
    await expect(canvas.getByRole('button', { name: 'Edit Upload and crop' })).toBeEnabled();
  },
};

export const WorkItemsPhone: Story = {
  args: { width: 'phone', touch: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};

const risks = [
  demoRisk('bank', {
    text: 'Because finance changes its bank in spring, the payment gateway may change too, which means writing the integration again.',
    rating: { likelihood: 'possible', impact: 'moderate' },
    response: 'reduce',
    workItemId: 'gateway',
  }),
  demoRisk('faces', {
    text: 'Because people upload anything, we may need somebody who checks the pictures, which means a page for that and more work every day.',
    description: 'Ask the legal department.',
    rating: { likelihood: 'likely', impact: 'major' },
    response: 'transfer',
    workItemId: 'billing',
  }),
  demoRisk('format', { text: 'Old phones may send unusual formats.' }),
];

export const Risks: Story = {
  render: ({ width, touch }) => (
    <RiskDemo
      risks={risks}
      modules={{ bank: signIn, faces: { ...picture, from: 'Gallery' }, format: picture }}
      outside={['faces', 'format']}
      width={width === 'phone' ? 'phone' : undefined}
      touch={touch}
    />
  ),
};

export const RisksPhone: Story = { ...Risks, args: { width: 'phone', touch: true } };
