import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import type { Boundary } from '../api';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import { BoundaryDemo } from './BoundaryDemo';
import { demoBoundary, longestText } from './boundaryDemoData';

const boundaries = [
  demoBoundary('eu', { text: 'All data stays in the European Union.', sourceDocumentId: 'brief', description: 'Agreed at the first meeting.\n\nBackups count too.' }),
  demoBoundary('login', { text: 'People sign in with the accounts they already have.', sourceDocumentId: 'notes' }),
  demoBoundary('plain', { text: 'The portal has to be live before the heating season starts.' }),
  demoBoundary('meters', { type: 'assumption', text: 'Meters send their values once a day.', sourceDocumentId: 'long' }),
  demoBoundary('mobile', { type: 'exclusion', text: 'No mobile app. The website works on phones.', description: 'May follow in the next phase.' }),
];

const meta = {
  title: 'Projects/BoundaryRow',
  component: BoundaryDemo,
  decorators: [withRouter],
  args: { boundaries },
} satisfies Meta<typeof BoundaryDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const rowOf = (canvasElement: HTMLElement, id: string) => canvasElement.querySelector<HTMLElement>(`[data-boundary="${id}"]`) as HTMLElement;
const listOf = (canvasElement: HTMLElement) => rowOf(canvasElement, 'long').closest('ul') as HTMLElement;

/** With and without a description and a source. A long name of a document is cut off and shown on hover and focus */
export const Groups: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    // At most 36 points with a mouse for a text of one line (FR-007)
    for (const { id } of boundaries) {
      await expect(rowOf(canvasElement, id).getBoundingClientRect().height).toBeLessThanOrEqual(36);
    }
    // The mark keeps its size beside a long name
    for (const mark of canvas.getAllByText('Outdated')) {
      await expect(mark.getBoundingClientRect().height).toBeLessThan(30);
      await expect(mark.scrollWidth).toBeLessThanOrEqual(mark.clientWidth);
    }
    await userEvent.click(canvas.getByRole('button', { name: /^Move Meters send.*to…$/ }));
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Move to Constraints', 'Move to Exclusions']);
  },
};

export const Plain: Story = { args: { boundaries: [boundaries[2]] } };

export const Described: Story = {
  args: { boundaries: [{ ...boundaries[0], sourceDocumentId: null }] },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.hover(canvas.getByRole('button', { name: /^Show the description of/ }));
    const popover = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: /^Description of/ });
    await waitFor(() => expect(popover).toBeVisible());
  },
};

export const OutdatedSource: Story = { args: { boundaries: [boundaries[1], boundaries[3]] } };

/** The documents are not loaded yet */
export const SourceUnknown: Story = {
  args: { documentsLoaded: false },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('link', { name: 'Source: Source document' })).toHaveLength(3);
  },
};

export const DetailsOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Details of All data/ }));
    await expect(canvas.getByRole('textbox')).toHaveFocus();
  },
};

/** Only the text can be edited until the boundary is stored */
export const Saving: Story = {
  args: { statuses: { plain: { isNew: true, isSaving: true } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /^Delete The portal/ })).toHaveAttribute('aria-disabled', 'true');
    await expect(canvas.getByRole('button', { name: /^Edit The portal/ })).toBeEnabled();
  },
};

export const NotSaved: Story = {
  args: {
    statuses: {
      eu: { textFailure: { reason: 'unknown', message: 'The server gave no clear answer.' } },
      login: { descriptionFailure: { reason: 'refused', message: 'The server refused the change.' } },
    },
  },
};

const uncertain = { isNew: true, textFailure: { reason: 'unknown', message: 'The server gave no clear answer.' } } as const;

/** A pasted list is repeated or dropped as a whole, so its message stands once, below the last row */
export const PastedListMayNotBeSaved: Story = {
  args: {
    boundaries: [boundaries[2], ...['Data migration', 'Training', 'Search optimisation'].map((text, index) => demoBoundary(`pasted${index}`, { type: boundaries[2].type, text }))],
    statuses: {
      pasted0: { ...uncertain, uncertain: { count: 3, isLast: false } },
      pasted1: { ...uncertain, uncertain: { count: 3, isLast: false } },
      pasted2: { ...uncertain, uncertain: { count: 3, isLast: true } },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('button', { name: 'Retry all 3' })).toHaveLength(1);
  },
};

export const ChangedBySomeoneElse: Story = {
  args: {
    statuses: {
      eu: { textFailure: { reason: 'changed', message: 'Someone changed this boundary after you opened it, so your change was not saved.' } },
    },
  },
};

export const DeletedBySomeoneElse: Story = {
  args: {
    statuses: {
      plain: { isGone: true, textFailure: { reason: 'missing', message: 'This boundary was deleted by someone else.' } },
      mobile: { isGone: true, descriptionFailure: { reason: 'missing', message: 'This boundary was deleted by someone else.' } },
    },
  },
};

const long = [
  demoBoundary('long', { text: longestText, sourceDocumentId: 'long', description: 'It has a description too.' }),
  demoBoundary('address', { text: `https://example.com/${'a-very-long-address-without-any-space'.repeat(8)}` }),
  demoBoundary('plain', { text: 'Short.' }),
];

/** Opening and closing the input keeps the height of the row, and nothing is wider than the list (FR-007, SC-007) */
const expectReadable: Story['play'] = async ({ canvas, canvasElement, userEvent }) => {
  const list = listOf(canvasElement);
  await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  const row = rowOf(canvasElement, 'long');
  const text = within(row).getByRole('button', { name: `Edit ${longestText}` });
  await expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight);

  const { height } = row.getBoundingClientRect();
  await userEvent.click(text);
  const input = canvas.getByRole('textbox');
  await expect(input).toHaveFocus();
  await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight);
  await expect(row.getBoundingClientRect().height).toBeCloseTo(height, 0);
  await userEvent.keyboard('{Escape}');
  await expect(row.getBoundingClientRect().height).toBeCloseTo(height, 0);
};

/** 328 points wide, a phone of 360 points without the page's edges */
export const LongestTextPhone: Story = { args: { boundaries: long, width: 'phone', touch: true }, play: expectReadable };
export const LongestTextTablet: Story = { args: { boundaries: long, width: 'tablet' }, play: expectReadable };
export const LongestTextDesktop: Story = { args: { boundaries: long, width: 'desktop' }, play: expectReadable };

/** One menu holds every action, so resolving an assumption takes two taps (SC-002) */
export const Phone: Story = {
  args: { width: 'phone', touch: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const button = canvas.getByRole('button', { name: /^Actions for Meters send/ });
    const { width, height } = button.getBoundingClientRect();
    await expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await userEvent.click(button);
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Move to Constraints' }));
    await waitFor(() => expect(rowOf(canvasElement, 'meters').closest('ul')).toHaveAccessibleName('Constraints'));
  },
};

export const TabletTouch: Story = { args: { width: 'tablet', touch: true } };

// As SC-003 asks: 500 boundaries spread over three groups, every tenth text with 500 characters,
// every second boundary with a source and a description of 500 characters
const sources = ['brief', 'notes', 'long'];
const fiveHundred = Array.from({ length: 500 }, (_, index): Boundary => {
  const isDetailed = index % 2 === 0;
  return demoBoundary(`b${index}`, {
    type: boundaryTypes[index % 3].type,
    // The tenth ones are odd and even in turn, so long texts come with and without details
    text: (index + Math.floor(index / 10)) % 10 === 0 ? longestText : `Boundary ${index}: the portal shows what the billing system knows.`,
    description: isDetailed ? longestText : '',
    sourceDocumentId: isDetailed ? sources[(index / 2) % 3] : null,
  });
});

/** The only story with 500 rows. It is measured against SC-003; its accessibility is that of the other stories */
export const FiveHundredRows: Story = {
  args: { boundaries: fiveHundred },
  parameters: { a11y: { test: 'off' } },
  tags: ['!autodocs'],
  // Only counts: finding elements by role among so many takes longer than what is measured
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-boundary]')).toHaveLength(500);
    await expect(fiveHundred.filter(({ text }) => text.length === 500)).toHaveLength(50);
  },
};
