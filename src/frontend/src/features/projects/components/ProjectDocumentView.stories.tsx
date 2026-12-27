import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { longMarkdown } from '../documents/storyTexts';
import { documentContentMaxLength, documentNameMaxLength } from '../limits';
import { ProjectDocumentView } from './ProjectDocumentView';

const meta = {
  title: 'Projects/ProjectDocumentView',
  component: ProjectDocumentView,
  decorators: [withRouter],
  args: {
    name: 'Requirements v2',
    shortDescription: 'Agreed with **customer care**.',
    origin: 'https://example.com/requirements-v2.docx, sent by customer care on 3 March',
    content: '# Scope\n\nThe portal for private customers.\n\n## Contracts\n\n- A customer sees all contracts.\n- A customer changes the contact details.',
    outdated: false,
    lastChange: { at: '2026-12-27T13:05:00Z', by: 'Jana Example' },
    onEdit: fn(),
    onDelete: fn(),
    onMark: fn(),
    overviewHref: '#documents',
  },
} satisfies Meta<typeof ProjectDocumentView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Complete: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 2, name: 'Requirements v2' })).toBeVisible();
    await expect(await canvas.findByRole('heading', { level: 3, name: 'Scope' }, { timeout: 5000 })).toBeVisible();
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
  },
};

export const NameOnly: Story = {
  args: { shortDescription: '', origin: '', content: '' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('This document has no content yet.')).toBeVisible();
  },
};

export const Outdated: Story = {
  args: { name: 'Requirements v1', outdated: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Mark as current' })).toBeVisible();
    await expect(canvas.getByText('This document is outdated and disregarded in contexts.')).toBeVisible();
  },
};

export const OriginWithoutAddress: Story = { args: { origin: 'Notes of the first workshop, paper binder in room 214' } };

// A long document has many tables, and all of them are named "Table"
const manyTables = { a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } } };

export const LongContent: Story = { args: { content: longMarkdown(20_000) }, parameters: manyTables };

/** The longest content a document can have; opening it is measured in research R-14 */
export const LongestContent: Story = { args: { content: longMarkdown(documentContentMaxLength) }, parameters: manyTables };

export const DeletedBySomeoneElse: Story = {
  args: { deletedElsewhere: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Go to the documents' })).toBeVisible();
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};

export const Marking: Story = {
  args: { marking: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Mark as outdated' })).toHaveAttribute('aria-busy', 'true');
  },
};

export const Mobile: Story = {
  args: {
    name: `Requirements for ${'n'.repeat(documentNameMaxLength - 17)}`,
    outdated: true,
    origin: `https://example.com/${'a-long-folder-name/'.repeat(8)}requirements.docx`,
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
