import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { BoundaryDemo } from './BoundaryDemo';
import { demoBoundary } from './boundaryDemoData';
import { demoModules, thirtyModules } from './moduleDemoData';
import { RiskDemo } from './RiskDemo';
import { demoRisk } from './riskDemoData';
import { WorkItemDemo } from './WorkItemDemo';
import { demoItem } from './workItemDemoData';

const items = [
  demoItem('accounts', { name: 'User accounts', area: 'Implementation' }),
  demoItem('login', { name: 'Login page', parent: 'accounts', area: 'Implementation', estimate: [8, 12, 20] }),
  demoItem('reset', { name: 'Forgotten password', parent: 'accounts', area: 'Implementation', estimate: [4, 6, 10] }),
  demoItem('profile', { name: 'Profile page', area: 'Implementation', estimate: [6, 9, 16] }),
  demoItem('gallery', { name: 'Gallery', area: 'Implementation' }),
  demoItem('upload', { name: 'Upload and crop', parent: 'gallery', area: 'Implementation', estimate: [10, 16, 30] }),
];

const meta = {
  title: 'Projects/Variants/AssignBar',
  component: WorkItemDemo,
  decorators: [withRouter],
  args: {
    items,
    assign: demoModules,
    modules: {
      gallery: { name: 'Profile picture', color: 'indigo' },
      upload: { name: 'Profile picture', color: 'indigo', from: 'Gallery' },
    },
  },
} satisfies Meta<typeof WorkItemDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const chipNames = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll('[data-part="module"][data-module-color]')].map((chip) => chip.getAttribute('aria-label'));

/** One press for each row. A row that follows another says so and stays as it is. Branches can still be folded */
export const ThreeModules: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(canvas.getByRole('toolbar', { name: 'Assign several' })).toBeVisible();
    await expect(canvas.getByRole('radio', { name: 'Sign-in' })).toHaveFocus();
    await userEvent.click(canvas.getByRole('button', { name: 'Assign Sign-in to Login page' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Login page: Sign-in');
    await userEvent.click(canvas.getByRole('button', { name: 'Assign Sign-in to Upload and crop' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Upload and crop follows “Gallery”.');
    await expect(chipNames(canvasElement)).toEqual([
      'Module of Login page: Sign-in',
      'Module of Gallery: Profile picture',
      'Module of Upload and crop: Profile picture, from Gallery',
    ]);
    await userEvent.click(canvas.getByRole('button', { name: 'Items under Gallery' }));
    await expect(canvas.queryByText('Upload and crop')).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Items under Gallery' }));
  },
};

/** Takes modules away */
export const NoModulePicked: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'No module' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Remove the module of Profile page' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Profile page: no module');
    await expect(chipNames(canvasElement)).toHaveLength(2);
  },
};

/** The bar stays at the top while the list scrolls */
export const ThirtyModules: Story = {
  args: { assign: thirtyModules, items: Array.from({ length: 60 }, (_, index) => demoItem(`i${index}`, { name: `Item ${index + 1}`, area: 'Implementation', estimate: [1, 2, 6] })), modules: {} },
};

/** Arrow keys go from row to row, Enter assigns, left and right fold, Tab leaves the list, and Escape ends it */
export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    const target = (name: string) => canvas.getByRole('button', { name: `Assign Profile picture to ${name}` });
    await waitFor(() => expect(canvas.getByRole('radio', { name: 'Sign-in' })).toHaveFocus());
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Profile picture' })).toBeChecked();
    target('User accounts').focus();
    await userEvent.keyboard('{ArrowDown}{Enter}{ArrowDown} ');
    await expect(target('Forgotten password')).toHaveFocus();
    await expect(canvas.getByRole('status')).toHaveTextContent('Forgotten password: Profile picture');
    await userEvent.keyboard('{Home}{ArrowLeft}');
    await expect(canvas.queryByText('Login page')).not.toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}');
    await expect(target('Login page')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('toolbar')).not.toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Edit Login page' })).toBeVisible();
  },
};

/** One line for the choice */
export const Phone: Story = {
  args: { width: 'phone', touch: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const select = canvas.getByRole('combobox', { name: 'Module' });
    await expect(select).toHaveFocus();
    await userEvent.click(select);
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole('option', { name: 'Profile picture' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Assign Profile picture to Login page' }));
    await expect(chipNames(canvasElement)).toContain('Module of Login page: Profile picture');
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};

export const Risks: Story = {
  render: () => (
    <RiskDemo
      risks={[
        demoRisk('bank', { text: 'The bank may change its interface.', description: 'Seen last year.', rating: { likelihood: 'likely', impact: 'major' }, response: 'reduce', workItemId: 'gateway' }),
        demoRisk('late', { text: 'The translations may arrive late.' }),
      ]}
      modules={{ bank: { name: 'Sign-in', color: 'violet' } }}
      assign={demoModules}
    />
  ),
};

export const Boundaries: Story = {
  render: () => (
    <BoundaryDemo
      boundaries={[
        demoBoundary('eu', { text: 'All data stays in the European Union.', sourceDocumentId: 'brief' }),
        demoBoundary('app', { type: 'exclusion', text: 'No mobile app.' }),
      ]}
      modules={{}}
      assign={demoModules}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Assign Sign-in to No mobile app.' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('No mobile app.: Sign-in');
  },
};
