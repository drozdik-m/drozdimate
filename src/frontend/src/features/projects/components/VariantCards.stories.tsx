import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';
import { demoModuleItems, demoVariant, demoVariants, demoModule, tenVariants, thirtyModuleItems } from './variantDemoData';
import { VariantDemo } from './VariantDemo';

const efforts = { photos: 87.3, payments: 212, 'bank-identity': null };

const meta = {
  title: 'Projects/Variants/VariantCards',
  component: VariantDemo,
  args: { variants: demoVariants, modules: demoModuleItems, efforts, onMove: fn() },
} satisfies Meta<typeof VariantDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const cardsOf = (canvasElement: HTMLElement) => Array.from(canvasElement.querySelectorAll<HTMLElement>('li:not([data-dnd-placeholder]) [data-variant-card]'));
const names = (canvasElement: HTMLElement) => cardsOf(canvasElement).map((card) => card.closest('fieldset')?.querySelector('legend')?.textContent);
/** The parts of the cards of the first line stand at the same height */
const expectSameRows = async (canvasElement: HTMLElement) => {
  const tops = cardsOf(canvasElement).map((card) => Array.from(card.children).map((part) => Math.round(part.getBoundingClientRect().top)));
  const line = tops.filter((card) => card[0] === tops[0][0]);
  await expect(line.length).toBeGreaterThan(1);
  for (const card of line) {
    await expect(card).toEqual(line[0]);
  }
};
/** dnd-kit registers handles a moment after they mount; it marks them once it listens to their keys */
const whenReady = (handle: HTMLElement) => waitFor(() => expect(handle).toHaveAttribute('aria-roledescription'));

/** The same module stands at the same height on all cards */
export const ThreeVariants: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expectSameRows(canvasElement);

    const box = canvas.getAllByRole('checkbox', { name: /^Online payments/ })[0];
    await userEvent.click(box);
    await expect(box).toBeChecked();
    await userEvent.click(box);
  },
};

/** Moved with the keys over the line of cards: to the side by one place, and down to the card below */
export const MovedByKeyboard: Story = {
  args: { variants: tenVariants },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Variant 1' });
    await whenReady(handle);
    const top = cardsOf(canvasElement)[0].getBoundingClientRect().top;
    const columns = cardsOf(canvasElement).filter((card) => card.getBoundingClientRect().top === top).length;
    await expect(columns).toBeGreaterThan(1);

    handle.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(names(canvasElement)[1]).toBe('Variant 1'));
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(names(canvasElement)[1 + columns]).toBe('Variant 1'));
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => expect(names(canvasElement)[columns]).toBe('Variant 1'));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(names(canvasElement)[0]).toBe('Variant 1'));
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(names(canvasElement)[columns]).toBe('Variant 1'));
    await userEvent.keyboard(' ');

    await waitFor(() => expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'v0', fromIndex: 0, toIndex: columns }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Move Variant 1' })).toHaveFocus());
  },
};

/** Dragged from the first line to the second */
export const MovedByPointer: Story = {
  args: { variants: tenVariants },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const handle = canvas.getByRole('button', { name: 'Move Variant 1' });
    await whenReady(handle);
    const top = cardsOf(canvasElement)[0].getBoundingClientRect().top;
    const columns = cardsOf(canvasElement).filter((card) => card.getBoundingClientRect().top === top).length;
    const from = handle.getBoundingClientRect();
    const to = cardsOf(canvasElement)[columns + 1].getBoundingClientRect();
    const start = { clientX: from.left + from.width / 2, clientY: from.top + from.height / 2 };
    const end = { clientX: to.left + to.width / 2, clientY: to.top + to.height / 2 };

    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: handle, coords: start },
      { coords: { clientX: start.clientX + 20, clientY: start.clientY + 20 } },
      { coords: { clientX: (start.clientX + end.clientX) / 2, clientY: (start.clientY + end.clientY) / 2 } },
      { coords: end },
      { coords: { clientX: end.clientX + 4, clientY: end.clientY + 4 } },
    ]);
    await waitFor(() => expect(names(canvasElement)[columns + 1]).toBe('Variant 1'));
    // The lifted handle ignores the pointer while it moves, so the button is released over the page
    await userEvent.pointer({ keys: '[/MouseLeft]', target: canvasElement });
    await waitFor(() => expect(args.onMove).toHaveBeenCalledExactlyOnceWith({ id: 'v0', fromIndex: 0, toIndex: columns + 1 }));
  },
};

export const ManDays: Story = { args: { unit: 'md' } };
export const OneVariant: Story = { args: { variants: demoVariants.slice(0, 1) } };
export const TenVariants: Story = { args: { variants: tenVariants } };
export const WithoutModules: Story = { args: { variants: [demoVariant('basic', { name: 'Basic portal' })], modules: [] } };
export const ThirtyModules: Story = {
  args: { modules: thirtyModuleItems, variants: demoVariants.map((variant, index) => ({ ...variant, moduleIds: thirtyModuleItems.slice(0, index * 10).map(({ id }) => id) })) },
};

/** The first card has no module yet, so the others show the second variant first */
export const SecondShownFirst: Story = { args: { variants: [demoVariant('empty', { name: 'Not set up yet' }), ...demoVariants.slice(1)] } };
export const NotEstimated: Story = { args: { notEstimated: 8 } };
export const NothingEstimated: Story = { args: { sharedEffort: null, efforts: { photos: null, payments: null, 'bank-identity': null }, notEstimated: 41 } };
export const NumbersNotKnown: Story = { args: { isLoading: true } };

const longNames = {
  variants: [
    demoVariant('long', { name: 'Portal for households, companies and their accountants, 2027', moduleIds: ['long', 'photos'] }),
    ...demoVariants.slice(1),
  ],
  modules: [demoModule('long', { text: 'Online payments by card, bank transfer and wallet of a phone', color: 'brown' }), ...demoModuleItems],
};
/** The rows stay equal when one of them wraps */
export const LongNames: Story = { args: longNames, play: ({ canvasElement }) => expectSameRows(canvasElement) };

export const States: Story = {
  args: {
    variants: [
      demoVariant('saving', { name: 'Being stored', moduleIds: ['photos'] }),
      demoVariant('failed', { name: 'Could not be stored' }),
      demoVariant('changed', { name: 'Changed by someone else' }),
      demoVariant('gone', { name: 'Deleted by someone else' }),
    ],
    statuses: {
      saving: { isNew: true, isSaving: true },
      failed: { nameFailure: { reason: 'unknown', message: 'The server could not be reached.' } },
      changed: { nameFailure: { reason: 'changed', message: 'Someone else changed this variant meanwhile.' } },
      gone: { isGone: true, nameFailure: { reason: 'missing', message: 'Someone else deleted this variant.' } },
    },
  },
  play: ({ canvasElement }) => expectSameRows(canvasElement),
};

export const RenameToTakenName: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit Basic portal' }));
    const input = canvas.getByRole('textbox', { name: 'Name of Basic portal' });
    await userEvent.clear(input);
    await userEvent.type(input, 'full portal{Enter}');
    await expect(canvas.getByRole('alert')).toBeVisible();
  },
};

/** One card on each line, and nothing scrolls sideways at 320 points */
export const PhoneWidth: Story = {
  args: longNames,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { scrollWidth, clientWidth } = canvasElement.ownerDocument.documentElement;
    await expect(scrollWidth).toBe(clientWidth);
  },
};
