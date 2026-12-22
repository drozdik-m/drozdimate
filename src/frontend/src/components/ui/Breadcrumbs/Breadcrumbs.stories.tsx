import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileText, Folder, Folders, Layers, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { Button } from '@/components/ui/Button';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';
import styles from './Breadcrumbs.stories.module.scss';

// 100 characters, the most a project name can have
const longName = 'Integration with the accounting system of the client and its partners, including the second phase 27';

const projects: BreadcrumbItem = { id: 'projects', icon: <Folders />, text: 'Projects', href: '#projects' };
const project = (name: string): BreadcrumbItem => ({ id: 'project', icon: <Folder />, text: name, href: '#project' });
const areas: BreadcrumbItem = { id: 'areas', icon: <Layers />, text: 'Areas', href: '#areas' };
const longSection: BreadcrumbItem = { id: 'section', icon: <FileText />, text: 'A section with a name far too long for any phone', href: '#section' };

const meta = {
  title: 'Components/Breadcrumbs',
  component: Breadcrumbs,
  tags: ['autodocs'],
  args: { items: [projects, project('Garden'), areas] },
  argTypes: { items: { control: false } },
} satisfies Meta<typeof Breadcrumbs>;

export default meta;
type Story = StoryObj<typeof meta>;

const onPhone: Story['decorators'] = (Story) => (
  <div className={styles.Phone}>
    <Story />
  </div>
);

/** The visible width of a crumb's text; a hidden text keeps about one pixel */
const textWidth = (list: HTMLElement, text: string) => within(list).getByText(text).getBoundingClientRect().width;
const isShown = (list: HTMLElement, text: string) => textWidth(list, text) > 2;
const isCut = (list: HTMLElement, text: string) => {
  const label = within(list).getByText(text);
  return label.scrollWidth > label.clientWidth;
};

async function expectOneLine(list: HTMLElement) {
  await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  const lineHeight = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5;
  await expect(list.getBoundingClientRect().height).toBeLessThanOrEqual(lineHeight + 0.5);
  const tops = within(list)
    .getAllByRole('listitem')
    .map((item) => Math.round(item.getBoundingClientRect().top));
  await expect(new Set(tops).size).toBe(1);
}

async function expectTargets(links: HTMLElement[]) {
  for (const link of links) {
    const { width, height } = link.getBoundingClientRect();
    await expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
  }
}

export const OneCrumb: Story = { args: { items: [projects] } };

export const TwoCrumbs: Story = {
  args: { items: [projects, { id: 'admin', icon: <ShieldCheck />, text: 'Administration', href: '#admin' }] },
};

export const ThreeCrumbs: Story = {
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list');
    await expectOneLine(list);
    await expect(['Projects', 'Garden', 'Areas'].every((text) => isShown(list, text))).toBe(true);
    await expectTargets(canvas.getAllByRole('link'));
  },
};

export const FourCrumbs: Story = {
  args: { items: [projects, project('Garden'), areas, { id: 'area', icon: <FileText />, text: 'Watering', href: '#area' }] },
};

export const LongProjectName: Story = {
  args: { items: [projects, project(longName), areas] },
  play: async ({ canvas }) => expectOneLine(canvas.getByRole('list')),
};

export const ShortNameOnPhone: Story = {
  decorators: [onPhone],
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list');
    await expectOneLine(list);
    await expect(['Projects', 'Garden', 'Areas'].every((text) => isShown(list, text))).toBe(true);
  },
};

export const LongNameOnPhone: Story = {
  args: { items: [projects, project(longName), areas] },
  decorators: [onPhone],
  play: async ({ canvas, canvasElement, userEvent }) => {
    const list = canvas.getByRole('list');
    await expectOneLine(list);
    // Both parents are icons, although "Projects" alone would fit
    await expect(isShown(list, 'Projects')).toBe(false);
    await expect(isShown(list, longName)).toBe(false);
    await expect(isShown(list, 'Areas')).toBe(true);
    await expect(isCut(list, 'Areas')).toBe(false);

    await expectTargets(canvas.getAllByRole('link'));

    // The names stay for assistive technology, and the tooltip shows them to everyone else
    const link = canvas.getByRole('link', { name: longName });
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.hover(link);
    await waitFor(() => expect(body.getByRole('tooltip')).toHaveTextContent(longName), { timeout: 3000 });
    await userEvent.unhover(link);
    await waitFor(() => expect(body.queryByRole('tooltip')).not.toBeInTheDocument(), { timeout: 3000 });
  },
};

/** Four crumbs are the most the line guarantees at 320 points */
export const FourCrumbsOnPhone: Story = {
  args: { items: [projects, project(longName), areas, longSection] },
  decorators: [onPhone],
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list');
    await expectOneLine(list);
    await expect(isCut(list, 'A section with a name far too long for any phone')).toBe(true);
    await expect(textWidth(list, 'A section with a name far too long for any phone')).toBeGreaterThan(40);
  },
};

/** Widening the space and shortening the name both bring the texts back */
export const Adapts: Story = {
  render: function Render() {
    const [name, setName] = useState(longName);
    const [wide, setWide] = useState(false);
    return (
      <>
        <div className={wide ? styles.Wide : styles.Phone}>
          <Breadcrumbs items={[projects, project(name), areas]} />
        </div>
        <Button size="sm" variant="secondary" onClick={() => setWide(!wide)}>
          Change width
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setName(name === longName ? 'Garden' : longName)}>
          Rename
        </Button>
      </>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const list = canvas.getByRole('list');
    const width = canvas.getByRole('button', { name: 'Change width' });
    const rename = canvas.getByRole('button', { name: 'Rename' });
    await expect(isShown(list, 'Projects')).toBe(false);

    await userEvent.click(rename);
    await waitFor(() => expect(isShown(list, 'Projects')).toBe(true));
    await expect(isShown(list, 'Garden')).toBe(true);

    await userEvent.click(rename);
    await waitFor(() => expect(isShown(list, 'Projects')).toBe(false));

    await userEvent.click(width);
    await waitFor(() => expect(isShown(list, 'Projects')).toBe(true));
    await expectOneLine(list);

    await userEvent.click(width);
    await waitFor(() => expect(isShown(list, 'Projects')).toBe(false));
  },
};

/** Text at 200 % on a screen 640 points wide */
export const EnlargedText: Story = {
  args: { items: [projects, project(longName), areas, longSection] },
  decorators: [onPhone],
  play: async ({ canvas }) => {
    const root = document.documentElement;
    root.style.fontSize = '200%';
    try {
      const list = canvas.getByRole('list');
      await waitFor(() => expect(list.getBoundingClientRect().height).toBeGreaterThan(40));
      await expectOneLine(list);
    } finally {
      root.style.fontSize = '';
    }
  },
};

/** Hover and pressed are pointer states; check them by hovering and pressing "Projects" in the canvas */
export const Focus: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Projects' })).toHaveFocus();
    // Every text is visible, so there is nothing for a tooltip to add
    await new Promise((resolve) => setTimeout(resolve, 800));
    await expect(within(canvasElement.ownerDocument.body).queryByRole('tooltip')).not.toBeInTheDocument();
  },
};

export const FocusOnIcon: Story = {
  args: { items: [projects, project(longName), areas] },
  decorators: [onPhone],
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Projects' })).toHaveFocus();
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).getByRole('tooltip')).toHaveTextContent('Projects'), { timeout: 3000 });
  },
};
