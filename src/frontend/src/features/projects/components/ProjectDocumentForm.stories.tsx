import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { ApiError } from '@/lib/api/errors';
import { withRouter } from '@/storybook/withRouter';
import { longMarkdown } from '../documents/storyTexts';
import { documentContentMaxLength, documentShortDescriptionMaxLength } from '../limits';
import { ProjectDocumentForm, type ProjectDocumentTexts } from './ProjectDocumentForm';

const stored: ProjectDocumentTexts = {
  name: 'Requirements v2',
  shortDescription: 'Agreed with **customer care**.',
  origin: 'https://example.com/requirements-v2.docx',
  content: '# Scope\n\nThe portal for private customers.',
  version: 'v1',
};

const otherNames = ['Client brief', 'Glossary'];

const meta = {
  title: 'Projects/ProjectDocumentForm',
  component: ProjectDocumentForm,
  decorators: [withRouter],
  args: {
    document: stored,
    otherNames,
    onSave: fn(async (values) => ({ ...values, version: 'v2' })),
    onLoadLatest: fn(async () => ({ ...stored, content: '# Scope\n\nWritten by someone else.', version: 'v3' })),
    onClose: fn(),
  },
} satisfies Meta<typeof ProjectDocumentForm>;

export default meta;
type Story = StoryObj<typeof meta>;
type PlayContext = Parameters<NonNullable<Story['play']>>[0];

const content = (canvas: PlayContext['canvas']) => canvas.getByRole('textbox', { name: 'Content' });
const save = (canvas: PlayContext['canvas']) => canvas.getByRole('button', { name: 'Save' });

export const New: Story = {
  args: { document: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    await expect(save(canvas)).toBeEnabled();
  },
};

export const Editing: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    await expect(save(canvas)).toHaveAttribute('aria-disabled', 'true');
  },
};

export const Invalid: Story = {
  args: { document: undefined },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Name' }), 'glossary');
    await userEvent.click(save(canvas));
    await expect(await canvas.findByText('Another document of this project already has this name.')).toBeVisible();
    await expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  },
};

export const NearTheLimits: Story = {
  args: {
    document: {
      ...stored,
      shortDescription: longMarkdown(documentShortDescriptionMaxLength - 20),
      content: 'd'.repeat(documentContentMaxLength - 100),
    },
  },
};

export const OverTheLimits: Story = {
  args: { document: { ...stored, shortDescription: longMarkdown(documentShortDescriptionMaxLength + 250) } },
};

export const Saving: Story = {
  args: { onSave: fn(() => new Promise<never>(() => {})) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(content(canvas), ' And more.');
    await userEvent.click(save(canvas));
    await expect(save(canvas)).toHaveAttribute('aria-busy', 'true');
  },
};

export const ChangedBySomeoneElse: Story = {
  args: { onSave: fn(() => Promise.reject(new ApiError(409, { code: 'ProjectDocumentChanged' }))) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.type(content(canvas), ' And more.');
    await userEvent.click(save(canvas));
    await userEvent.click(await canvas.findByRole('button', { name: 'Load latest version' }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('alertdialog', { name: 'Load the latest version?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await expect(content(canvas)).toHaveValue(`${stored.content} And more.`);
  },
};

export const DeletedBySomeoneElse: Story = {
  args: { deletedElsewhere: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Save as new document' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Discard' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  },
};

/**
 * The buttons stay at the bottom edge of the window, and the browser leaves their height free when it scrolls to the line being typed.
 * Simulated keys do not scroll, so the typing itself was checked with real ones (research R-12).
 */
const keepsTheBarInSight = async ({ canvas }: PlayContext) => {
  const bar = save(canvas).parentElement?.parentElement as HTMLElement;
  await expect(document.documentElement.scrollHeight).toBeGreaterThan(window.innerHeight * 3);
  for (const top of [0, 1_500, document.documentElement.scrollHeight]) {
    window.scrollTo(0, top);
    await expect(save(canvas).getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  }
  await waitFor(() => expect(getComputedStyle(document.documentElement).scrollPaddingBlockEnd).toBe(`${bar.offsetHeight}px`));
};

export const TallerThanTheWindow: Story = {
  args: { document: { ...stored, content: longMarkdown(12_000) } },
  play: keepsTheBarInSight,
};

export const TallerThanTheWindowOnMobile: Story = {
  args: { document: { ...stored, content: longMarkdown(12_000) } },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: keepsTheBarInSight,
};

/** The longest content a document can have; opening and typing are measured in research R-14 */
export const LongestContent: Story = {
  args: { document: { ...stored, content: longMarkdown(documentContentMaxLength - 1_000) } },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
